#!/usr/bin/env python3
"""Writes the shortcut that passes new texts and notifications to LifeHub.

    build.py <team id> <out file> [installed bundle IDs...]

It has three triggers (a text message, a notification, a chat app being closed) and one LifeHub action for each.
With bundle IDs it lists only the apps that are on the iPhone. install.sh signs the result.
"""
import plistlib, sys, uuid

LIFEHUB = "com.viditkbhatnagar.lifehub"
CHAT = {
    "net.whatsapp.WhatsApp": "WhatsApp",
    "net.whatsapp.WhatsAppSMB": "WhatsApp Business",
    "com.microsoft.skype.teams": "Teams",
    "com.tinyspeck.chatlyio": "Slack",
    "ph.telegra.Telegraph": "Telegram",
    "org.whispersystems.signal": "Signal",
    "com.google.Dynamite": "Google Chat",
    "com.microsoft.Office.Outlook": "Outlook",
    "com.google.Gmail": "Gmail",
}
WORK = {
    "com.atlassian.jira.app": "Jira",
    "com.fogcreek.trello": "Trello",
    "com.github.stormbreaker.prod": "GitHub",
}


def app(bundle, name):
    return {"BundleIdentifier": bundle, "Name": name, "TeamIdentifier": "None"}


def field(trigger, prop=None):
    """What a trigger hands over, such as a notification's title."""
    value = {"Type": "TriggerOutput", "TriggerIdentifier": trigger}
    if prop:
        value["Aggrandizements"] = [{"Type": "WFPropertyVariableAggrandizement", "PropertyName": prop}]
    return {"Value": {"string": "\ufffc", "attachmentsByRange": {"{0, 1}": value}}, "WFSerializationType": "WFTextTokenString"}


def action(team, intent, **fields):
    about = {"TeamIdentifier": team, "BundleIdentifier": LIFEHUB, "Name": "LifeHub", "AppIntentIdentifier": intent}
    return {"WFWorkflowActionIdentifier": f"{LIFEHUB}.{intent}", "WFWorkflowActionParameters": {"UUID": str(uuid.uuid4()).upper(), "AppIntentDescriptor": about, **fields}}


def trigger(kind, **parameters):
    return {"WFTriggerIdentifier": kind, "WFTriggerUUID": str(uuid.uuid4()).upper(), "WFTriggerSerializedParameters": parameters}


def shortcut(team, installed):
    chat = [app(*a) for a in CHAT.items() if not installed or a[0] in installed]
    work = [app(*a) for a in WORK.items() if not installed or a[0] in installed]
    # Every bank text contains an "a", and iOS wants at least one condition.
    any_text = {"Value": {"WFActionParameterFilterPrefix": 1, "WFContentPredicateBoundedDate": False, "WFActionParameterFilterTemplates": [{"Property": "Message", "Operator": 1, "Removable": False, "Values": {"Text": "a"}}]}, "WFSerializationType": "WFContentPredicateTableTemplate"}
    triggers = [trigger("WFMessageTrigger", WFMessageConditions=any_text)]
    actions = [action(team, "ReadMessageIntent", message=field("WFMessageTrigger", "Content"), sender=field("WFMessageTrigger", "Sender"))]
    if chat or work:
        triggers.append(trigger("WFNotificationTrigger", SelectedApps=chat + work))
        note = {name: field("WFNotificationTrigger", prop) for name, prop in (("app", "App"), ("from", "Title"), ("subtitle", "Subtitle"), ("text", "Body"))}
        actions.append(action(team, "ReadNotificationIntent", **note))
    triggers.append(trigger("WFAppInFocusTrigger", WFSelectedApps=chat + [app("com.apple.MobileSMS", "Messages")], WFAppState="closed"))
    actions.append(action(team, "AppReadIntent", app=field("WFAppInFocusTrigger")))
    return {
        "WFWorkflowTriggers": triggers, "WFWorkflowActions": actions,
        "WFWorkflowIcon": {"WFWorkflowIconStartColor": 255, "WFWorkflowIconGlyphNumber": 59511},
        "WFWorkflowClientVersion": "5114.0.8.3", "WFWorkflowMinimumClientVersion": 900, "WFWorkflowMinimumClientVersionString": "900",
        "WFWorkflowHasShortcutInputVariables": False, "WFWorkflowImportQuestions": [], "WFWorkflowTypes": [],
        "WFWorkflowInputContentItemClasses": [], "WFWorkflowOutputContentItemClasses": [],
    }


if __name__ == "__main__":
    team, out, *installed = sys.argv[1:]
    with open(out, "wb") as f:
        plistlib.dump(shortcut(team, set(installed)), f, fmt=plistlib.FMT_BINARY)
