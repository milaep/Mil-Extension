/*
 * Mil-Extension — Safe CSInterface Bridge
 * Explicitly loads & initializes host/bootstrap.jsx using CSInterface extension path
 * (avoids the known CEP <ScriptPath> $.fileName bug) and captures exact ExtendScript errors.
 */
(function (global) {
  "use strict";

  var cs = null;
  var hasCEP = false;
  var initPromise = null;

  if (typeof global.CSInterface === "function" && global.__adobe_cep__) {
    cs = new global.CSInterface();
    hasCEP = true;
  }

  function escapeForSingleQuotedLiteral(str) {
    return String(str)
      .replace(/\\/g, "\\\\")
      .replace(/'/g, "\\'")
      .replace(/\r/g, "\\r")
      .replace(/\n/g, "\\n")
      .replace(/\u2028/g, "\\u2028")
      .replace(/\u2029/g, "\\u2029");
  }

  function getExtPath() {
    return cs.getSystemPath(global.SystemPath.EXTENSION).replace(/\\/g, "/").replace(/\/+$/, "");
  }

  function evalRaw(script) {
    return new Promise(function (resolve, reject) {
      if (!hasCEP || !cs) {
        reject({
          code: "NO_CEP_HOST",
          message: "Not running inside Adobe After Effects CEP runtime.",
          details: "Open this panel via Window > Extensions > Mil-Extension.",
          warnings: []
        });
        return;
      }
      try {
        cs.evalScript(script, function (res) {
          resolve(res);
        });
      } catch (err) {
        reject({
          code: "EVALSCRIPT_ERROR",
          message: "Failed to invoke ExtendScript.",
          details: err && err.message ? err.message : String(err),
          warnings: []
        });
      }
    });
  }

  function parseEnvelope(raw, contextLabel) {
    if (raw === "EvalScript error." || raw === "" || raw === undefined || raw === null) {
      throw {
        code: "EVALSCRIPT_ERROR",
        message: "ExtendScript error calling " + contextLabel + ".",
        details: String(raw),
        warnings: []
      };
    }
    var parsed;
    try {
      parsed = JSON.parse(raw);
    } catch (parseErr) {
      throw {
        code: "INVALID_RESPONSE",
        message: "Host returned non-JSON output for " + contextLabel + ".",
        details: String(raw).slice(0, 300),
        warnings: []
      };
    }
    if (!parsed || typeof parsed.ok !== "boolean") {
      throw {
        code: "INVALID_RESPONSE",
        message: "Host returned malformed envelope for " + contextLabel + ".",
        details: String(raw).slice(0, 300),
        warnings: []
      };
    }
    if (!parsed.ok) {
      throw parsed;
    }
    return parsed;
  }

  function loadAndInitHost() {
    var rawExtPath = getExtPath();
    var extPath = escapeForSingleQuotedLiteral(rawExtPath);
    var bootstrapPath = extPath + "/host/bootstrap.jsx";
    var safeDetails = escapeForSingleQuotedLiteral(rawExtPath.replace(/"/g, '\\"')) + "/host/bootstrap.jsx";
    var cmd = "(function(){try{" +
      "var __f=new File('" + bootstrapPath + "');" +
      "if(!__f.exists){return '{\"ok\":false,\"code\":\"INIT_ERROR\",\"message\":\"Missing bootstrap.jsx\",\"details\":\"" + safeDetails + "\",\"warnings\":[]}';}" +
      "$.evalFile(__f);" +
      "return $.global.MilExt.init('" + extPath + "');" +
      "}catch(__e){" +
      "var __m=String(__e).replace(/\\\\/g,'\\\\\\\\').replace(/\"/g,'\\\\\"').replace(/[\\r\\n]+/g,' ');" +
      "var __l=(__e&&__e.line)?__e.line:'';" +
      "return '{\"ok\":false,\"code\":\"INIT_ERROR\",\"message\":\"'+__m+'\",\"details\":\"line '+__l+'\",\"warnings\":[]}';" +
      "}}())";

    return evalRaw(cmd).then(function (raw) {
      return parseEnvelope(raw, "bootstrap.init");
    });
  }

  function ensureHostReady(forceReload) {
    if (!hasCEP || !cs) {
      return Promise.reject({
        code: "NO_CEP_HOST",
        message: "Not running inside Adobe After Effects CEP runtime.",
        details: "Open this panel via Window > Extensions > Mil-Extension.",
        warnings: []
      });
    }
    if (!forceReload && initPromise) {
      return initPromise;
    }
    if (forceReload) {
      initPromise = loadAndInitHost();
      return initPromise;
    }
    var checkCmd = "(function(){return (typeof $.global.MilExt!=='undefined'&&$.global.MilExt._loaded)?'READY':'NEED_INIT';}())";
    initPromise = evalRaw(checkCmd).then(function (state) {
      if (state === "READY") {
        return { ok: true, code: "OK", message: "Host already ready.", data: null, warnings: [] };
      }
      return loadAndInitHost();
    }).catch(function (err) {
      initPromise = null;
      throw err;
    });
    return initPromise;
  }

  function invoke(route, payload) {
    return ensureHostReady(false).then(function () {
      var jsonStr = JSON.stringify(payload || {});
      var escRoute = escapeForSingleQuotedLiteral(route);
      var escJson = escapeForSingleQuotedLiteral(jsonStr);
      var call = "(function(){try{" +
        "if(typeof $.global.MilExt==='undefined'||!$.global.MilExt._loaded){return '{\"ok\":false,\"code\":\"NOT_INITIALIZED\",\"message\":\"Host not initialized\",\"details\":\"\",\"warnings\":[]}';}" +
        "return $.global.MilExt.dispatch('" + escRoute + "','" + escJson + "');" +
        "}catch(__e){" +
        "var __m=String(__e).replace(/\\\\/g,'\\\\\\\\').replace(/\"/g,'\\\\\"').replace(/[\\r\\n]+/g,' ');" +
        "var __l=(__e&&__e.line)?__e.line:'';" +
        "return '{\"ok\":false,\"code\":\"EVALSCRIPT_ERROR\",\"message\":\"'+__m+'\",\"details\":\"line '+__l+'\",\"warnings\":[]}';" +
        "}}())";

      return evalRaw(call).then(function (raw) {
        return parseEnvelope(raw, route);
      });
    }).catch(function (err) {
      if (err && err.code === "NOT_INITIALIZED") {
        initPromise = null;
        return ensureHostReady(true).then(function () {
          return invoke(route, payload);
        });
      }
      throw err;
    });
  }

  function reloadHost() {
    initPromise = null;
    return ensureHostReady(true);
  }

  global.MilBridge = {
    hasCEP: hasCEP,
    cs: cs,
    invoke: invoke,
    reloadHost: reloadHost
  };
}(window));
