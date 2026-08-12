"use strict";
var syntaqlite = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/index.ts
  var index_exports = {};
  __export(index_exports, {
    BUILTIN_PRESETS: () => BUILTIN_PRESETS,
    DialectConfigManager: () => DialectConfigManager,
    DialectManager: () => DialectManager,
    Engine: () => Engine,
    SchemaContextManager: () => SchemaContextManager,
    VERSION_OPTIONS: () => VERSION_OPTIONS,
    attachLspPort: () => attachLspPort,
    parseSimple: () => parseSimple,
    versionToInt: () => versionToInt
  });

  // src/engine.ts
  var import_meta = {url: window.location.origin};
  var DEFAULT_RUNTIME_JS = "";
  var DEFAULT_RUNTIME_WASM = "";
  function embeddedLangCode(lang) {
    return lang === "python" ? 0 : 1;
  }
  var Engine = class {
    constructor(config = {}) {
      this.status = "Loading...";
      this.statusError = false;
      this.module = void 0;
      this.encoder = new TextEncoder();
      this.decoder = new TextDecoder();
      this.sessionNewRaw = void 0;
      this.sessionFreeRaw = void 0;
      this.setDialectRaw = void 0;
      this.clearDialectRaw = void 0;
      this.allocRaw = void 0;
      this.freeRaw = void 0;
      this.resultPtrRaw = void 0;
      this.resultLenRaw = void 0;
      this.resultFreeRaw = void 0;
      this.setSqliteVersionRaw = void 0;
      this.setCflagRaw = void 0;
      this.clearCflagRaw = void 0;
      this.clearAllCflagsRaw = void 0;
      this.getCflagListRaw = void 0;
      this.embeddedExtractRaw = void 0;
      this.embeddedDiagnosticsRaw = void 0;
      this.embeddedSemanticTokensRaw = void 0;
      this.lspMessageRaw = void 0;
      this.rpcRaw = void 0;
      this.currentLangMode = "sql";
      /** Handle for the WASM session all calls run against. 0 = not created yet. */
      this.session = 0;
      /** Sequence for `syntaqlite/setSessionContext` request ids. */
      this.contextSeq = 0;
      /** Last session context applied, so it can be re-applied after dialect switches. */
      this.sessionContext = null;
      this.config = config;
    }
    get ready() {
      return this.module !== void 0;
    }
    /** The underlying Emscripten module, e.g. to share with another Engine
     *  via `EngineConfig.runtime`. Undefined until load() completes. */
    get runtimeModule() {
      return this.module;
    }
    /** Free the WASM session. The engine must not be used after this. */
    dispose() {
      if (this.session !== 0 && this.sessionFreeRaw) {
        this.sessionFreeRaw(this.session);
        this.session = 0;
      }
    }
    updateStatus(text, isError = false) {
      this.status = text;
      this.statusError = isError;
    }
    async load() {
      const module = this.config.runtime ?? await loadRuntimeModule(this.config);
      this.module = module;
      this.sessionNewRaw = this.resolveRuntimeFn("wasm_session_new");
      this.sessionFreeRaw = this.resolveRuntimeFn("wasm_session_free");
      this.setDialectRaw = this.tryResolveRuntimeFn("wasm_set_dialect");
      this.clearDialectRaw = this.tryResolveRuntimeFn("wasm_clear_dialect");
      this.allocRaw = this.resolveRuntimeFn("wasm_alloc");
      this.freeRaw = this.resolveRuntimeFn("wasm_free");
      this.resultPtrRaw = this.resolveRuntimeFn("wasm_result_ptr");
      this.resultLenRaw = this.resolveRuntimeFn("wasm_result_len");
      this.resultFreeRaw = this.resolveRuntimeFn("wasm_result_free");
      this.setSqliteVersionRaw = this.tryResolveRuntimeFn("wasm_set_sqlite_version");
      this.setCflagRaw = this.tryResolveRuntimeFn("wasm_set_cflag");
      this.clearCflagRaw = this.tryResolveRuntimeFn("wasm_clear_cflag");
      this.clearAllCflagsRaw = this.tryResolveRuntimeFn("wasm_clear_all_cflags");
      this.getCflagListRaw = this.tryResolveRuntimeFn("wasm_get_cflag_list");
      this.embeddedExtractRaw = this.tryResolveRuntimeFn("wasm_embedded_extract");
      this.embeddedDiagnosticsRaw = this.tryResolveRuntimeFn("wasm_embedded_diagnostics");
      this.embeddedSemanticTokensRaw = this.tryResolveRuntimeFn("wasm_embedded_semantic_tokens");
      this.lspMessageRaw = this.tryResolveRuntimeFn("wasm_lsp_message");
      this.rpcRaw = this.tryResolveRuntimeFn("wasm_rpc");
      this.session = this.sessionNewRaw() >>> 0;
      if (this.session === 0) {
        throw new Error("wasm_session_new failed");
      }
    }
    resolveRuntimeFn(symbol) {
      const fn = this.module[`_${symbol}`];
      if (typeof fn !== "function") {
        throw new Error(`missing runtime function: _${symbol}`);
      }
      return fn;
    }
    /** Like resolveRuntimeFn but returns undefined if not found. */
    tryResolveRuntimeFn(symbol) {
      const fn = this.module[`_${symbol}`];
      return typeof fn === "function" ? fn : void 0;
    }
    resolveDialectFn(symbol, localScope = void 0) {
      if (localScope && typeof localScope[symbol] === "function") {
        return localScope[symbol];
      }
      if (localScope && typeof localScope[`_${symbol}`] === "function") {
        return localScope[`_${symbol}`];
      }
      const direct = this.module[`_${symbol}`];
      if (typeof direct === "function") {
        return direct;
      }
      if (typeof this.module.cwrap === "function") {
        try {
          return this.module.cwrap(symbol, "number", []);
        } catch {
        }
      }
      throw new Error(`missing dialect symbol: ${symbol}`);
    }
    heapU8() {
      const heap = this.module.HEAPU8;
      if (!heap) throw new Error("runtime HEAPU8 is not available");
      return heap;
    }
    async loadDialectFromUrl(url, symbol) {
      const localScope = {};
      if (url) {
        if (typeof this.module.loadDynamicLibrary !== "function") {
          throw new Error("runtime module does not expose loadDynamicLibrary");
        }
        const maybePromise = this.module.loadDynamicLibrary(
          url,
          { loadAsync: true, global: false, nodelete: true },
          localScope
        );
        if (maybePromise && typeof maybePromise.then === "function") {
          await maybePromise;
        }
      }
      let ptr;
      try {
        const fn = this.resolveDialectFn(symbol, localScope);
        ptr = fn() >>> 0;
      } catch {
        throw new Error(`Symbol "${symbol}" not found in the WASM module.`);
      }
      if (ptr === 0) throw new Error(`Symbol "${symbol}" returned undefined.`);
      this.setDialectPointer(ptr);
      return { symbol, ptr, label: symbol };
    }
    withInput(sql, fn) {
      const input = this.encoder.encode(sql);
      const ptr = this.allocRaw(input.length);
      if (input.length > 0 && ptr === 0) throw new Error("allocation failed");
      if (input.length > 0) this.heapU8().set(input, ptr);
      try {
        return fn(ptr, input.length);
      } finally {
        this.freeRaw(ptr, input.length);
      }
    }
    readAndClearResult() {
      const ptr = this.resultPtrRaw();
      const len = this.resultLenRaw();
      const text = len === 0 ? "" : this.decoder.decode(this.heapU8().subarray(ptr, ptr + len));
      this.resultFreeRaw();
      return text;
    }
    setDialectPointer(ptr) {
      if (!this.setDialectRaw) throw new Error("dialect switching not supported by this runtime");
      const status = this.setDialectRaw(this.session, ptr >>> 0);
      const detail = this.readAndClearResult();
      if (status !== 0) {
        throw new Error(detail || `wasm_set_dialect failed with status ${status}`);
      }
      this.reapplySessionContext();
    }
    reapplySessionContext() {
      if (!this.sessionContext) return;
      if (this.sessionContext.kind === "json") {
        this.applySessionContextJson(this.sessionContext.json);
      } else {
        this.applySessionContextDdl(this.sessionContext.sql);
      }
    }
    clearDialectPointer() {
      if (!this.clearDialectRaw) return;
      this.clearDialectRaw(this.session);
      this.readAndClearResult();
    }
    /** Parse SQL into AST JSON. Parse errors are data, not exceptions. */
    parse(sql) {
      return this.rpc({ op: "parse", sql }, (_, v) => v === null ? void 0 : v);
    }
    /** Format SQL. Throws when the input cannot be formatted. */
    format(sql, opts = {}) {
      const request = { op: "format", sql };
      if (opts.lineWidth !== void 0) request.line_width = opts.lineWidth;
      if (opts.indentWidth !== void 0) request.indent_width = opts.indentWidth;
      if (opts.keywordCase !== void 0) request.keyword_case = opts.keywordCase;
      if (opts.semicolons !== void 0) request.semicolons = opts.semicolons;
      const result = this.rpc(request);
      return result.formatted;
    }
    /** Tokenize SQL. Throws on malformed input. */
    tokenize(sql) {
      const result = this.rpc({ op: "tokenize", sql });
      return result.tokens;
    }
    /** Semantic tokens for an embedded-language document (see setLanguageMode).
     *  Returns a pre-encoded Uint32Array (5 u32s per token) or undefined on
     *  failure. SQL documents are served over LSP (`textDocument/semanticTokens`).
     *  @experimental Embedded language support is experimental and may change. */
    embeddedSemanticTokens(source) {
      if (this.currentLangMode === "sql" || !this.embeddedSemanticTokensRaw) return void 0;
      const lang = embeddedLangCode(this.currentLangMode);
      try {
        const count = this.withInput(
          source,
          (ptr, len) => this.embeddedSemanticTokensRaw(this.session, lang, ptr, len)
        );
        if (count <= 0) {
          this.resultFreeRaw();
          return count === 0 ? new Uint32Array(0) : void 0;
        }
        const rptr = this.resultPtrRaw();
        const rlen = this.resultLenRaw();
        const bytes = this.heapU8().slice(rptr, rptr + rlen);
        this.resultFreeRaw();
        return new Uint32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4);
      } catch (e) {
        console.warn("wasm_embedded_semantic_tokens failed:", e);
        return void 0;
      }
    }
    /** Diagnostics for an embedded-language document (see setLanguageMode).
     *  SQL documents are served over LSP (`textDocument/publishDiagnostics`).
     *  @experimental Embedded language support is experimental and may change. */
    embeddedDiagnostics(source) {
      if (this.currentLangMode === "sql" || !this.embeddedDiagnosticsRaw) {
        return { ok: false, diagnostics: [] };
      }
      const lang = embeddedLangCode(this.currentLangMode);
      try {
        const count = this.withInput(
          source,
          (ptr, len) => this.embeddedDiagnosticsRaw(this.session, lang, ptr, len)
        );
        const text = this.readAndClearResult();
        if (count < 0) return { ok: false, diagnostics: [] };
        if (count === 0) return { ok: true, diagnostics: [] };
        const diagnostics = JSON.parse(text);
        return { ok: true, diagnostics };
      } catch (e) {
        console.warn("wasm_embedded_diagnostics failed:", e);
        return { ok: false, diagnostics: [] };
      }
    }
    /** Whether this runtime exposes the LSP JSON-RPC entry point. */
    get lspSupported() {
      return this.lspMessageRaw !== void 0;
    }
    /** Handle one LSP JSON-RPC message against this engine's in-process
     *  language server. Returns the outgoing messages as parsed objects
     *  (response plus server notifications). Drive it exactly like a
     *  standalone LSP server, lifecycle included. */
    lspMessage(message) {
      if (!this.lspMessageRaw) {
        throw new Error("LSP not supported by this runtime");
      }
      const json = typeof message === "string" ? message : JSON.stringify(message);
      const count = this.withInput(json, (ptr, len) => this.lspMessageRaw(this.session, ptr, len));
      const text = this.readAndClearResult();
      if (count < 0) {
        throw new Error(text || "wasm_lsp_message failed");
      }
      return count === 0 ? [] : JSON.parse(text);
    }
    /** Validate SQL in one shot without an editor session. Schema-aware when
     *  a catalog is provided via `schemaDdl`, `tables`, or `views`. Throws on
     *  malformed input. */
    analyze(sql, opts = {}) {
      const request = { op: "analyze", sql };
      if (opts.schemaDdl !== void 0) request.schema_ddl = opts.schemaDdl;
      if (opts.tables !== void 0) request.tables = opts.tables;
      if (opts.views !== void 0) request.views = opts.views;
      if (opts.modules !== void 0) request.modules = opts.modules;
      return this.rpc(request);
    }
    /** One-shot JSON-RPC op — the CLI `serve json` protocol. Returns the
     *  op's result value; throws on error. */
    rpc(request, reviver) {
      if (!this.rpcRaw) {
        throw new Error("RPC not supported by this runtime");
      }
      const json = JSON.stringify(request);
      const status = this.withInput(json, (ptr, len) => this.rpcRaw(this.session, ptr, len));
      const text = this.readAndClearResult();
      if (status !== 0) {
        throw new Error(text || "wasm_rpc failed");
      }
      const frame = JSON.parse(text, reviver);
      if (!frame.ok) {
        throw new Error(frame.error ?? "rpc failed");
      }
      return frame.result;
    }
    /** Set the active language mode. Diagnostics, semantic tokens, and extraction
     *  dispatch to the SQL or embedded implementation based on this mode.
     *  @experimental Embedded language support is experimental and may change. */
    setLanguageMode(lang) {
      this.currentLangMode = lang;
    }
    /** Extract SQL fragments from `source`. Returns empty in SQL mode (O(1) fast path).
     *  In embedded mode the WASM extractor runs for the language set by setLanguageMode.
     *  @experimental Embedded language support is experimental and may change. */
    extract(source) {
      if (this.currentLangMode === "sql") return { ok: true, fragments: [] };
      if (!this.embeddedExtractRaw) return { ok: true, fragments: [] };
      const lang = embeddedLangCode(this.currentLangMode);
      try {
        const count = this.withInput(source, (ptr, len) => this.embeddedExtractRaw(lang, ptr, len));
        const text = this.readAndClearResult();
        if (count < 0) return { ok: false, fragments: [] };
        if (count === 0) return { ok: true, fragments: [] };
        const fragments = JSON.parse(text);
        return { ok: true, fragments };
      } catch (e) {
        console.warn("wasm_embedded_extract failed:", e);
        return { ok: false, fragments: [] };
      }
    }
    setSqliteVersion(version) {
      if (!this.setSqliteVersionRaw) return;
      const status = this.withInput(
        version,
        (ptr, len) => this.setSqliteVersionRaw(this.session, ptr, len)
      );
      const detail = this.readAndClearResult();
      if (status !== 0) {
        throw new Error(detail || `wasm_set_sqlite_version failed with status ${status}`);
      }
    }
    setCflag(name) {
      if (!this.setCflagRaw) return;
      const status = this.withInput(name, (ptr, len) => this.setCflagRaw(this.session, ptr, len));
      const detail = this.readAndClearResult();
      if (status !== 0) {
        throw new Error(detail || `wasm_set_cflag failed with status ${status}`);
      }
    }
    clearCflag(name) {
      if (!this.clearCflagRaw) return;
      const status = this.withInput(name, (ptr, len) => this.clearCflagRaw(this.session, ptr, len));
      const detail = this.readAndClearResult();
      if (status !== 0) {
        throw new Error(detail || `wasm_clear_cflag failed with status ${status}`);
      }
    }
    clearAllCflags() {
      if (!this.clearAllCflagsRaw) return;
      this.clearAllCflagsRaw(this.session);
    }
    getCflagList() {
      if (!this.getCflagListRaw) return [];
      this.getCflagListRaw();
      const text = this.readAndClearResult();
      if (!text) return [];
      try {
        return JSON.parse(text);
      } catch {
        return [];
      }
    }
    /** Set the schema session context from structured catalog JSON, via the
     *  `syntaqlite/setSessionContext` extension request. Throws on rejection. */
    setSessionContext(json) {
      this.sessionContext = { kind: "json", json };
      this.applySessionContextJson(json);
    }
    clearSessionContext() {
      this.sessionContext = null;
      try {
        this.applySessionContext({});
      } catch (e) {
        console.warn("clearSessionContext skipped:", e);
      }
    }
    /** Set the schema session context from DDL. DDL that fails to parse is
     *  reported in `error`; statements that did parse are still applied. */
    setSessionContextDdl(sql) {
      const result = this.applySessionContextDdl(sql);
      if (result.ok) this.sessionContext = { kind: "ddl", sql };
      return result;
    }
    applySessionContextJson(json) {
      this.applySessionContext({ context: JSON.parse(json) });
    }
    applySessionContextDdl(sql) {
      try {
        const errors = this.applySessionContext({ ddl: sql });
        if (errors.length > 0) return { ok: false, error: errors.join("\n") };
        return { ok: true };
      } catch (e) {
        return { ok: false, error: e.message };
      }
    }
    /** Send a `syntaqlite/setSessionContext` extension request to the
     *  language server. Returns the (possibly empty) DDL parse errors;
     *  throws if the server rejects the request. */
    applySessionContext(params) {
      const id = `session-context-${this.contextSeq++}`;
      const out = this.lspMessage({
        jsonrpc: "2.0",
        id,
        method: "syntaqlite/setSessionContext",
        params
      });
      const response = out.find((m) => m && typeof m === "object" && m.id === id);
      if (response?.error) {
        throw new Error(response.error.message);
      }
      return response?.result?.errors ?? [];
    }
  };
  var FACTORY_NAME = "createSyntaqliteRuntime";
  async function loadRuntimeModule(config) {
    const jsPath = config.runtimeJsPath ?? DEFAULT_RUNTIME_JS;
    const wasmPath = config.runtimeWasmPath ?? (config.runtimeJsPath ? config.runtimeJsPath.replace(/\.js$/, ".wasm") : DEFAULT_RUNTIME_WASM);
    const moduleConfig = {
      noInitialRun: true,
      locateFile(path) {
        if (path === "syntaqlite_wasm.wasm" || path === "syntaqlite-wasm.wasm") {
          return wasmPath;
        }
        return path;
      }
    };
    const factory = await loadFactory(jsPath);
    return factory(moduleConfig);
  }
  function loadFactory(jsPath) {
    if (typeof document !== "undefined") {
      return new Promise((resolve, reject) => {
        const existing = globalThis[FACTORY_NAME];
        if (typeof existing === "function") {
          resolve(existing);
          return;
        }
        const script = document.createElement("script");
        script.src = jsPath;
        script.async = true;
        script.onload = () => {
          const fn = globalThis[FACTORY_NAME];
          if (typeof fn !== "function") {
            reject(new Error(`${jsPath} did not define ${FACTORY_NAME}`));
            return;
          }
          resolve(fn);
        };
        script.onerror = () => reject(new Error(`failed to load ${jsPath}`));
        document.head.appendChild(script);
      });
    }
    return import(
      /* @vite-ignore */
      /* webpackIgnore: true */
      jsPath
    ).then((mod) => {
      const factory = mod.default ?? mod;
      if (typeof factory !== "function") {
        throw new Error(`${jsPath} did not export a factory function`);
      }
      return factory;
    });
  }

  // src/lsp.ts
  function attachLspPort(engine, port) {
    port.onmessage = (ev) => {
      for (const out of engine.lspMessage(ev.data)) {
        port.postMessage(out);
      }
    };
  }

  // src/dialect.ts
  var import_meta2 = {};
  var DEFAULT_SQLITE_WASM = "";
  var BUILTIN_PRESETS = [
    // SQLite is a side module; the runtime loads it via loadDynamicLibrary.
    { id: "sqlite", label: "SQLite", wasmUrl: DEFAULT_SQLITE_WASM, symbol: "syntaqlite_sqlite_dialect_template" }
  ];
  var DialectManager = class {
    constructor(config = {}) {
      this.active = void 0;
      this.customLabel = void 0;
      this.cache = /* @__PURE__ */ new Map();
      this.presets = config.presets ?? BUILTIN_PRESETS;
      this.onDialectChanged = config.onDialectChanged;
      this.activePresetId = this.presets[0]?.id ?? "";
    }
    getPresets() {
      return this.presets;
    }
    async loadDefault(engine) {
      await this.selectPreset(engine, this.presets[0]);
    }
    async selectPreset(engine, preset) {
      if (!engine.ready) {
        engine.updateStatus("Runtime is not initialized yet.", true);
        this.onDialectChanged?.();
        return;
      }
      try {
        const binding = await this.loadCached(engine, preset.wasmUrl, preset.symbol, preset.label);
        engine.setDialectPointer(binding.ptr);
        this.active = binding;
        this.activePresetId = preset.id;
        this.customLabel = void 0;
        engine.updateStatus(`Dialect: ${preset.label}`);
      } catch (err) {
        engine.updateStatus(`Failed to load ${preset.label}: ${err.message}`, true);
      }
      this.onDialectChanged?.();
    }
    async loadFromFile(engine, file, symbol) {
      if (!engine.ready) {
        return "Runtime is not initialized yet.";
      }
      const url = URL.createObjectURL(file);
      try {
        const binding = await engine.loadDialectFromUrl(url, symbol);
        binding.label = file.name;
        engine.setDialectPointer(binding.ptr);
        this.active = binding;
        this.activePresetId = "custom";
        this.customLabel = file.name;
        engine.updateStatus(`Dialect: ${file.name}`);
        return void 0;
      } catch (err) {
        return err.message;
      } finally {
        URL.revokeObjectURL(url);
      }
    }
    async loadCached(engine, wasm, symbol, label) {
      const cached = this.cache.get(symbol);
      if (cached) return cached;
      const binding = await engine.loadDialectFromUrl(wasm, symbol);
      binding.label = label;
      this.cache.set(symbol, binding);
      return binding;
    }
  };

  // src/dialect_config.ts
  var VERSION_OPTIONS = [
    "latest",
    "3.47.0",
    "3.46.0",
    "3.45.0",
    "3.41.0",
    "3.39.0",
    "3.38.0",
    "3.35.0",
    "3.31.0",
    "3.30.0",
    "3.28.0",
    "3.25.0",
    "3.24.0",
    "3.23.0"
  ];
  function versionToInt(version) {
    if (version === "latest") return 2147483647;
    const parts = version.split(".");
    if (parts.length !== 3) return 2147483647;
    const [major, minor, patch] = parts.map(Number);
    return major * 1e6 + minor * 1e3 + patch;
  }
  var DialectConfigManager = class {
    constructor() {
      this.availableCflags = [];
    }
    loadAvailableCflags(engine) {
      this.availableCflags = engine.getCflagList();
    }
    /** Return cflag entries whose minVersion <= the given version. */
    visibleCflagEntries(version) {
      const ver = versionToInt(version);
      return this.availableCflags.filter(
        (e) => e.minVersion === 0 || e.minVersion <= ver
      );
    }
    /** Return cflag names whose minVersion <= the given version. */
    visibleCflags(version) {
      return this.visibleCflagEntries(version).map((e) => e.name);
    }
    apply(engine, version, cflags) {
      engine.setSqliteVersion(version);
      engine.clearAllCflags();
      const visible = new Set(this.visibleCflags(version));
      for (const suffix of cflags) {
        if (visible.has(suffix)) {
          engine.setCflag(suffix);
        }
      }
    }
  };

  // src/schema.ts
  function parseSimple(rawText) {
    const tables = [];
    for (const raw of rawText.split("\n")) {
      const line = raw.trim();
      if (line === "" || line.startsWith("#")) continue;
      const colonIdx = line.indexOf(":");
      if (colonIdx === -1) {
        const name = line.trim();
        if (name) tables.push({ name, columns: [] });
      } else {
        const name = line.slice(0, colonIdx).trim();
        const colsPart = line.slice(colonIdx + 1).trim();
        const columns = colsPart ? colsPart.split(",").map((c) => c.trim()).filter(Boolean) : [];
        if (name) tables.push({ name, columns });
      }
    }
    return { tables, views: [], functions: [] };
  }
  var SchemaContextManager = class {
    constructor() {
      this.parseError = void 0;
      /** Number of tables successfully loaded, or undefined when no schema is set. */
      this.parsedTableCount = void 0;
      this.lastAppliedKey = "";
    }
    /**
     * Apply schema to the engine.
     * Pass `force=true` to re-apply even when rawText/format haven't changed
     * (needed after dialect switches that reset the engine's LSP host).
     * Returns true if the schema was actually applied.
     */
    apply(engine, rawText, format, force = false) {
      const key = `${format}:${rawText}`;
      if (!force && key === this.lastAppliedKey) return false;
      this.lastAppliedKey = key;
      if (rawText.trim() === "") {
        this.parseError = void 0;
        this.parsedTableCount = void 0;
        engine.clearSessionContext();
      } else if (format === "ddl") {
        const result = engine.setSessionContextDdl(rawText);
        if (result.ok) {
          this.parseError = void 0;
        } else {
          this.parseError = result.error;
        }
      } else {
        this.parseError = void 0;
        const payload = parseSimple(rawText);
        this.parsedTableCount = payload.tables.length;
        engine.setSessionContext(JSON.stringify(payload));
      }
      return true;
    }
  };
  return __toCommonJS(index_exports);
})();
