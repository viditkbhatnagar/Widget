import Compression
import Foundation

/// Opens the holdings file Zerodha gives, as .xlsx or .csv, into plain rows.
enum Spreadsheet {
    struct Sheet: Encodable { let name: String; let rows: [[String]] }

    static func open(_ url: URL) -> [Sheet] {
        guard let data = try? Data(contentsOf: url) else { return [] }
        if data.starts(with: [0x50, 0x4B]) { return workbook(data) }
        guard let text = String(data: data, encoding: .utf8) ?? String(data: data, encoding: .isoLatin1) else { return [] }
        return [Sheet(name: url.deletingPathExtension().lastPathComponent, rows: csv(text))]
    }

    static func csv(_ text: String) -> [[String]] {
        var rows: [[String]] = [], row: [String] = [], cell = "", inQuotes = false
        var letters = Array(text.replacing("\r\n", with: "\n"))[...]
        while let c = letters.popFirst() {
            switch c {
            case "\"" where inQuotes && letters.first == "\"": cell.append("\""); letters.removeFirst()
            case "\"": inQuotes.toggle()
            case "," where !inQuotes, "\t" where !inQuotes: row.append(cell); cell = ""
            case "\n" where !inQuotes: row.append(cell); rows.append(row); row = []; cell = ""
            default: cell.append(c)
            }
        }
        if !cell.isEmpty || !row.isEmpty { row.append(cell); rows.append(row) }
        return rows
    }

    private static func workbook(_ data: Data) -> [Sheet] {
        let files = unzip(data)
        let shared = files["xl/sharedStrings.xml"].map { SharedText.read($0) } ?? []
        let targets = files["xl/_rels/workbook.xml.rels"].map { Attributes.read($0, "Relationship") } ?? []
        return (files["xl/workbook.xml"].map { Attributes.read($0, "sheet") } ?? []).enumerated().compactMap { index, sheet in
            let target = targets.first { $0["Id"] == sheet["r:id"] }?["Target"] ?? "worksheets/sheet\(index + 1).xml"
            let path = target.hasPrefix("/") ? String(target.dropFirst()) : "xl/\(target)"
            guard let file = files[path] else { return nil }
            return Sheet(name: sheet["name"] ?? "", rows: Cells.read(file, shared))
        }
    }

    /// Reads a zip through its index, the only part of the format a spreadsheet needs.
    private static func unzip(_ data: Data) -> [String: Data] {
        let bytes = [UInt8](data)
        func u16(_ i: Int) -> Int { i + 1 < bytes.count ? Int(bytes[i]) | Int(bytes[i + 1]) << 8 : 0 }
        func u32(_ i: Int) -> Int { u16(i) | u16(i + 2) << 16 }
        guard bytes.count > 22, let end = stride(from: bytes.count - 22, through: max(0, bytes.count - 66_000), by: -1).first(where: { u32($0) == 0x0605_4B50 }) else { return [:] }
        var files: [String: Data] = [:]
        var at = u32(end + 16)
        for _ in 0..<u16(end + 10) {
            guard u32(at) == 0x0201_4B50 else { break }
            let method = u16(at + 10), packed = u32(at + 20), size = u32(at + 24), nameLength = u16(at + 28), local = u32(at + 42)
            let name = String(decoding: bytes[(at + 46)..<min(at + 46 + nameLength, bytes.count)], as: UTF8.self)
            let start = local + 30 + u16(local + 26) + u16(local + 28)
            at += 46 + nameLength + u16(at + 30) + u16(at + 32)
            guard name.hasSuffix(".xml") || name.hasSuffix(".rels"), size > 0, size < 40_000_000, start + packed <= bytes.count else { continue }
            let body = Array(bytes[start..<(start + packed)])
            if method == 0 { files[name] = Data(body); continue }
            var out = [UInt8](repeating: 0, count: size)
            let written = compression_decode_buffer(&out, size, body, packed, nil, COMPRESSION_ZLIB)
            if written > 0 { files[name] = Data(out.prefix(written)) }
        }
        return files
    }

    private class Reader: NSObject, XMLParserDelegate {
        func run(_ data: Data) { let parser = XMLParser(data: data); parser.delegate = self; parser.parse() }
    }
    private final class Attributes: Reader {
        let wanted: String; var found: [[String: String]] = []
        init(_ wanted: String) { self.wanted = wanted }
        static func read(_ data: Data, _ element: String) -> [[String: String]] { let r = Attributes(element); r.run(data); return r.found }
        func parser(_ parser: XMLParser, didStartElement name: String, namespaceURI: String?, qualifiedName: String?, attributes: [String: String]) { if name == wanted { found.append(attributes) } }
    }
    private final class SharedText: Reader {
        var found: [String] = [], current = "", inText = false
        static func read(_ data: Data) -> [String] { let r = SharedText(); r.run(data); return r.found }
        func parser(_ parser: XMLParser, didStartElement name: String, namespaceURI: String?, qualifiedName: String?, attributes: [String: String]) { if name == "si" { current = "" }; inText = name == "t" }
        func parser(_ parser: XMLParser, foundCharacters text: String) { if inText { current += text } }
        func parser(_ parser: XMLParser, didEndElement name: String, namespaceURI: String?, qualifiedName: String?) { if name == "si" { found.append(current) }; if name == "t" { inText = false } }
    }
    private final class Cells: Reader {
        let shared: [String]; var rows: [[String]] = [], row: [String] = [], column = 0, type = "", value = "", inValue = false
        init(_ shared: [String]) { self.shared = shared }
        static func read(_ data: Data, _ shared: [String]) -> [[String]] { let r = Cells(shared); r.run(data); return r.rows }
        func parser(_ parser: XMLParser, didStartElement name: String, namespaceURI: String?, qualifiedName: String?, attributes: [String: String]) {
            switch name {
            case "row": row = []
            case "c":
                type = attributes["t"] ?? ""; value = ""
                let letters = (attributes["r"] ?? "").prefix { $0.isLetter }
                column = letters.isEmpty ? row.count : letters.unicodeScalars.reduce(0) { $0 * 26 + Int($1.value) - 64 } - 1
            case "v", "t": inValue = true
            default: break
            }
        }
        func parser(_ parser: XMLParser, foundCharacters text: String) { if inValue { value += text } }
        func parser(_ parser: XMLParser, didEndElement name: String, namespaceURI: String?, qualifiedName: String?) {
            switch name {
            case "v", "t": inValue = false
            case "c":
                while row.count < column { row.append("") }
                row.append(type == "s" ? Int(value).flatMap { shared.indices.contains($0) ? shared[$0] : nil } ?? "" : value)
            case "row": rows.append(row)
            default: break
            }
        }
    }
}
