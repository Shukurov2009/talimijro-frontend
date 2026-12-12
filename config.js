// Runtime configuration - loaded before the app bundle.
// Change the API URL here after deployment; no rebuild is required.
(function () {
  var host = window.location.hostname;
  var isLocal =
    host === "localhost" || host === "127.0.0.1" || host === "" || host === "0.0.0.0";

  window.__TALIMIJRO_CONFIG__ = {
    apiUrl: isLocal
      ? "http://127.0.0.1:8010/api/v1"
      : "https://roland-liberty-environments-focusing.trycloudflare.com/api/v1",
  };
})();
