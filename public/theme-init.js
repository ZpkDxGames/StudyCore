(function () {
  try {
    var root = document.documentElement;
    var pathname =
      window.location && typeof window.location.pathname === "string"
        ? window.location.pathname
        : "";

    if (
      pathname === "/scheduler-preview" ||
      pathname.indexOf("/scheduler-preview/") === 0
    ) {
      return;
    }

    if (
      root &&
      root.getAttribute("data-sc5-root-detached") === "1" &&
      (pathname === "/" || pathname === "")
    ) {
      return;
    }

    var raw = window.localStorage.getItem("studycore:v1");
    var theme = "system";

    if (raw) {
      var parsed = JSON.parse(raw);
      if (parsed && parsed.preferences && parsed.preferences.theme) {
        var candidate = parsed.preferences.theme;
        if (candidate === "light" || candidate === "dark" || candidate === "system") {
          theme = candidate;
        }
      }
    }

    var systemDark =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches;
    var isDark = theme === "dark" || (theme === "system" && systemDark);

    root.classList.toggle("dark", isDark);
    root.classList.toggle("light", !isDark);
    root.dataset.theme = isDark ? "dark" : "light";
  } catch {
    // Fallback handled by CSS prefers-color-scheme and client hydration.
  }
})();
