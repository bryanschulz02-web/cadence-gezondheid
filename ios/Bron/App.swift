// Toont de web-app uit de map web. Alle schermen zitten in de app; alleen cijfers komen van OpenAthlete.
import UIKit
import WebKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
  var window: UIWindow?
  func application(_ app: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
    window = UIWindow(frame: UIScreen.main.bounds)
    window?.rootViewController = Scherm()
    window?.makeKeyAndVisible()
    return true
  }
}

/// Geeft bestanden uit de map web aan de pagina, op een vast eigen adres. Daardoor blijft de opslag bewaard.
final class Bestanden: NSObject, WKURLSchemeHandler {
  private let root = Bundle.main.bundleURL.appendingPathComponent("web").standardizedFileURL
  private let types = ["html": "text/html", "css": "text/css", "js": "text/javascript", "png": "image/png", "ttf": "font/ttf", "otf": "font/otf", "webmanifest": "application/manifest+json"]
  func webView(_ v: WKWebView, start task: WKURLSchemeTask) {
    let url = task.request.url!, path = url.path.isEmpty || url.path == "/" ? "/index.html" : url.path
    let file = root.appendingPathComponent(path).standardizedFileURL
    guard file.path.hasPrefix(root.path + "/"), let data = try? Data(contentsOf: file) else { task.didFailWithError(URLError(.fileDoesNotExist)); return }
    let head = ["Content-Type": types[file.pathExtension] ?? "application/octet-stream", "Content-Length": String(data.count), "Cache-Control": "no-store"]
    task.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: head)!)
    task.didReceive(data)
    task.didFinish()
  }
  func webView(_ v: WKWebView, stop task: WKURLSchemeTask) {}
}

final class Scherm: UIViewController, WKUIDelegate, WKNavigationDelegate {
  private var web: WKWebView!
  private let start = URL(string: "gezondheid://app/")!
  override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }
  override func viewDidLoad() {
    super.viewDidLoad()
    let dark = UIColor(red: 16 / 255, green: 21 / 255, blue: 24 / 255, alpha: 1), conf = WKWebViewConfiguration()
    conf.setURLSchemeHandler(Bestanden(), forURLScheme: "gezondheid")
    web = WKWebView(frame: .zero, configuration: conf)
    web.uiDelegate = self; web.navigationDelegate = self
    web.isOpaque = false; web.backgroundColor = dark; web.scrollView.backgroundColor = dark; view.backgroundColor = dark
    web.scrollView.contentInsetAdjustmentBehavior = .never; web.scrollView.bounces = false
    web.translatesAutoresizingMaskIntoConstraints = false
    view.addSubview(web)
    NSLayoutConstraint.activate([
      web.topAnchor.constraint(equalTo: view.topAnchor), web.bottomAnchor.constraint(equalTo: view.bottomAnchor),
      web.leadingAnchor.constraint(equalTo: view.leadingAnchor), web.trailingAnchor.constraint(equalTo: view.trailingAnchor),
    ])
    web.load(URLRequest(url: start))
  }
  // Links naar buiten openen in Safari, nooit in de app
  func webView(_ v: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
    guard let url = action.request.url else { return decisionHandler(.cancel) }
    if url.scheme == "gezondheid" { return decisionHandler(.allow) }
    if url.scheme == "https", action.navigationType == .linkActivated { UIApplication.shared.open(url) }
    decisionHandler(.cancel)
  }
  func webView(_ v: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
    let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
    a.addAction(UIAlertAction(title: "Annuleren", style: .cancel) { _ in completionHandler(false) })
    a.addAction(UIAlertAction(title: "Wissen", style: .destructive) { _ in completionHandler(true) })
    present(a, animated: true)
  }
  func webViewWebContentProcessDidTerminate(_ v: WKWebView) { v.load(URLRequest(url: start)) }
  #if DEBUG
  // Alleen in de testversie voor de simulator: voert een proef uit en schrijft de uitkomst weg
  func webView(_ v: WKWebView, didFinish n: WKNavigation!) {
    guard let js = ProcessInfo.processInfo.environment["PROEF"] else { return }
    v.callAsyncJavaScript(js, arguments: [:], in: nil, in: .page) { r in
      let out = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("proef.txt")
      try? "\(r)".write(to: out, atomically: true, encoding: .utf8)
    }
  }
  #endif
}
