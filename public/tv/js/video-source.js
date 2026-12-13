(function () {
  "use strict";
  // Older VIDAA engines may provide URL without URLSearchParams, or only anchor URL parsing.
  function parse(value) {
    try { return new URL(value); } catch (e) {
      if (!/^https?:\/\//i.test(value) || typeof document === "undefined") return null;
      var anchor = document.createElement("a"); anchor.href = value;
      return anchor;
    }
  }
  function query(url, key) {
    var parts = (url.search || "").replace(/^\?/, "").split("&");
    for (var i = 0; i < parts.length; i++) {
      var pair = parts[i].split("=");
      try { if (decodeURIComponent(pair[0]) === key) return decodeURIComponent(pair.slice(1).join("=").replace(/\+/g, " ")); } catch (e) { /* ignore malformed query */ }
    }
    return null;
  }
  function resolve(value) {
    if (!value || !value.trim()) return { type: "invalid", url: "" };
    var url = parse(value.trim());
    if (!url) return { type: "invalid", url: "" };
    if (!/^https?:$/.test(url.protocol)) return { type: "invalid", url: "" };
    var host = url.hostname.toLowerCase().replace(/^www\./, ""), parts = url.pathname.split("/").filter(Boolean);
    if (["youtube.com", "m.youtube.com", "youtube-nocookie.com", "youtu.be"].indexOf(host) >= 0) {
      var id = host === "youtu.be" ? parts[0] : query(url, "v") || (["embed", "shorts", "live", "v"].indexOf(parts[0]) >= 0 ? parts[1] : "");
      if (!id || !/^[\w-]{11}$/.test(id)) return { type: "invalid", url: "" };
      var time = query(url, "start") || query(url, "t") || "0", match = time.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/);
      var start = /^\d+$/.test(time) ? Number(time) : match ? Number(match[1] || 0) * 3600 + Number(match[2] || 0) * 60 + Number(match[3] || 0) : 0;
      return { type: "youtube", id: id, start: start, url: "https://www.youtube.com/embed/" + id };
    }
    if (host === "drive.google.com") {
      var drive = url.pathname.match(/^\/file\/d\/([\w-]+)/), file = drive && drive[1] || query(url, "id");
      if (file && /^[\w-]+$/.test(file)) return { type: "embed", url: "https://drive.google.com/file/d/" + file + "/preview" };
    }
    if (host === "vimeo.com" || host === "player.vimeo.com") {
      var vm = url.pathname.match(/(?:^\/|\/video\/)(\d+)/);
      if (vm) {
        var embed = "https://player.vimeo.com/video/" + vm[1], pathHash = url.pathname.match(/^\/\d+\/([a-f\d]+)/), hash = query(url, "h") || pathHash && pathHash[1];
        if (hash) embed += "?h=" + encodeURIComponent(hash);
        return { type: "embed", url: embed };
      }
    }
    if (host === "dropbox.com") {
      var params = (url.search || "").replace(/^\?/, "").split("&").filter(function (part) { return part && !/^(dl|raw)=/.test(part); });
      params.push("raw=1");
      return { type: "media", url: url.protocol + "//" + url.host + url.pathname + "?" + params.join("&") + (url.hash || "") };
    }
    return { type: "media", url: value.trim() };
  }
  window.VideoSource = { resolve: resolve, isHls: function (url) { return /\.m3u8(?:[?#]|$)/i.test(url) || /[?&](?:format|type)=(?:hls|m3u8)(?:&|$)/i.test(url); } };
})();