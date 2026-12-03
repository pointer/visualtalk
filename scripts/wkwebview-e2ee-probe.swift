// Headless macOS WKWebView runner for the media-E2EE feasibility probe.
//
//   swift scripts/wkwebview-e2ee-probe.swift "<url>"
//
// Loads the Vite dev server's probe route (?mode=e2ee-probe&auto=1&…) in a
// real WKWebView — the same engine family the Tauri desktop shell uses —
// waits for the page to post its JSON result through
// window.webkit.messageHandlers.probe, prints it to stdout and exits.
// JS console errors/warnings are mirrored to stderr for debugging.
//
// Disposable: delete together with src/lib/e2eeProbe.js once
// docs/e2ee-media-feasibility.md holds every shell's results.
import AppKit
import Foundation
import WebKit

let args = CommandLine.arguments
guard args.count > 1, let target = URL(string: args[1]) else {
    FileHandle.standardError.write(
        "usage: swift scripts/wkwebview-e2ee-probe.swift <probe-url>\n".data(using: .utf8)!)
    exit(2)
}

final class Handler: NSObject, WKScriptMessageHandler, WKUIDelegate, WKNavigationDelegate {
    func userContentController(
        _ controller: WKUserContentController, didReceive message: WKScriptMessage
    ) {
        switch message.name {
        case "probe":
            print(message.body)
            exit(0)
        default: // probeConsole
            FileHandle.standardError.write(
                "\(message.body)\n".data(using: .utf8)!)
        }
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!,
                 withError error: Error) {
        FileHandle.standardError.write(
            "NAV FAIL: \(error.localizedDescription)\n".data(using: .utf8)!)
        exit(4)
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        FileHandle.standardError.write("NAV OK\n".data(using: .utf8)!)
    }

    // The probe publishes synthetic media, but grant anyway so a permission
    // prompt can never wedge a headless run.
    func webView(
        _ webView: WKWebView,
        requestMediaCapturePermissionFor origin: WKSecurityOrigin,
        initiatedByFrame frame: WKFrameInfo,
        type: WKMediaCaptureType,
        decisionHandler: @escaping (WKPermissionDecision) -> Void
    ) {
        decisionHandler(.grant)
    }
}

let config = WKWebViewConfiguration()
config.mediaTypesRequiringUserActionForPlayback = []
let handler = Handler()
config.userContentController.add(handler, name: "probe")
config.userContentController.add(handler, name: "probeConsole")
config.userContentController.addUserScript(WKUserScript(
    source: """
    (function () {
      var tap = function (level) {
        return function () {
          var text = Array.prototype.map.call(arguments, String).join(' ');
          try {
            window.webkit.messageHandlers.probeConsole.postMessage(level + ': ' + text);
          } catch (e) { /* handler absent */ }
        };
      };
      console.error = tap('ERROR');
      console.warn = tap('WARN');
    })();
    """,
    injectionTime: .atDocumentStart,
    forMainFrameOnly: true))

let webView = WKWebView(
    frame: NSRect(x: 0, y: 0, width: 1280, height: 800), configuration: config)
webView.uiDelegate = handler
webView.navigationDelegate = handler
webView.load(URLRequest(url: target))

let deadline = Date().addingTimeInterval(240)
while Date() < deadline {
    RunLoop.current.run(mode: .default, before: Date().addingTimeInterval(0.1))
}
FileHandle.standardError.write(
    "TIMEOUT: probe page never posted a result\n".data(using: .utf8)!)
exit(3)
