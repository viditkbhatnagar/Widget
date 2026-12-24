"""Answers like Gmail's IMAP server, for testing. Sends its answers in small, awkward pieces."""
import socketserver, base64, time, quopri
def word(s): return "=?UTF-8?B?" + base64.b64encode(s.encode()).decode() + "?="
def q(s): return "=?UTF-8?Q?" + "".join(f"={b:02X}" if b > 126 or b in b"=?_" else ("_" if b == 32 else chr(b)) for b in s.encode()) + "?="
def who(name, box, host): return f'(({name} NIL "{box}" "{host}"))'
def mail(n, uid, date, subject, sender, headers=""):
    h = headers + "\r\n"
    return f'* {n} FETCH (UID {uid} ENVELOPE ("{date}" {subject} {sender} {sender} {sender} ((NIL NIL "me" "example.com")) NIL NIL NIL "<{uid}@mail>") BODY[HEADER.FIELDS (LIST-UNSUBSCRIBE AUTO-SUBMITTED PRECEDENCE)] {{{len(h)}}}\r\n{h})\r\n'
literal = 'He said "hi" (twice)'
MAILS = "".join([
    mail(1, 101, "Thu, 24 Dec 2026 10:12:13 +0530", '"Re: Deck for Monday"', who('"Priya Nair"', "priya.nair", "example.com")),
    mail(2, 102, "Wed, 23 Dec 2026 08:00:00 +0000 (UTC)", f'"{word("बैठक का समय?")}"', who(f'"{word("अनिता राव")}"', "anita", "example.org")),
    mail(3, 103, "Wed, 23 Dec 2026 09:00:00 GMT", f"{{{len(literal)}}}\r\n{literal}", who(f'"{q("José Q")}"', "jose", "example.net")),
    mail(4, 104, "Wed, 23 Dec 2026 09:00:00 +0000", '"This week in tech"', who('"Tech Weekly"', "editor", "tech.example"), "List-Unsubscribe: <mailto:x@tech.example>\r\n"),
    mail(5, 105, "Wed, 23 Dec 2026 09:00:00 +0000", '"Out of office"', who('"Sam"', "sam", "example.com"), "Auto-Submitted: auto-replied\r\n"),
    mail(6, 106, "Wed, 23 Dec 2026 09:00:00 +0000", '"Your receipt"', who('"Shop"', "no-reply", "shop.example")),
    mail(7, 107, "Wed, 23 Dec 2026 09:00:00 +0000", '"Note to self"', who('NIL', "me", "example.com")),
])
class Talk(socketserver.StreamRequestHandler):
    def say(self, text):
        data = text.encode()
        for i in range(0, len(data), 97): self.wfile.write(data[i:i + 97]); self.wfile.flush(); time.sleep(0.002)
    def handle(self):
        self.say("* OK Gimap ready for requests from 1.2.3.4 abc\r\n"); user = ""
        for raw in self.rfile:
            line = raw.decode().rstrip("\r\n"); tag, _, rest = line.partition(" "); up = rest.upper()
            if up.startswith("LOGIN"):
                user = rest.split('"')[1]
                if "wrong" in rest: self.say(f"{tag} NO [AUTHENTICATIONFAILED] Invalid credentials (Failure)\r\n"); continue
                if user == "me@example.com" and rest != 'LOGIN "me@example.com" "abcd efgh \\"q\\\\"': self.say(f"{tag} BAD quoting\r\n"); continue
                self.say(f"* CAPABILITY IMAP4rev1 UNSELECT IDLE X-GM-EXT-1\r\n{tag} OK {user} authenticated (Success)\r\n")
            elif up.startswith("EXAMINE INBOX"):
                if user.startswith("silent"): time.sleep(60); return
                self.say(f"* FLAGS (\\Answered \\Flagged \\Draft \\Deleted \\Seen)\r\n* 7 EXISTS\r\n* 0 RECENT\r\n{tag} OK [READ-ONLY] INBOX selected. (Success)\r\n")
            elif up.startswith("UID SEARCH X-GM-RAW"):
                self.say(("* SEARCH\r\n" if user.startswith("empty") else "* SEARCH 101 102 103 104 105 106 107\r\n") + f"{tag} OK SEARCH completed (Success)\r\n")
            elif up.startswith("UID FETCH 101,102,103,104,105,106,107 (ENVELOPE BODY.PEEK["): self.say(MAILS + f"{tag} OK Success\r\n")
            elif up.startswith("LOGOUT"): self.say(f"* BYE LOGOUT Requested\r\n{tag} OK 73 good day (Success)\r\n"); return
            else: self.say(f"{tag} BAD Unknown command {rest}\r\n")
socketserver.ThreadingTCPServer.allow_reuse_address = True
socketserver.ThreadingTCPServer(("127.0.0.1", 11143), Talk).serve_forever()
