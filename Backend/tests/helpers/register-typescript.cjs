// Alternativa local a tsx cuando os.userInfo falla con uv_os_get_passwd/ENOMEM.
// Solo se carga con node --require en pruebas. No reemplaza el typecheck.
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("../../../Frontend/node_modules/typescript");
const frontend = path.resolve(__dirname, "../../../Frontend/src");
const resolveOriginal = Module._resolveFilename;
Module._resolveFilename = function (request, parent, ...rest) {
  if (request.startsWith("@/")) request = path.join(frontend, request.slice(2));
  try { return resolveOriginal.call(this, request, parent, ...rest); }
  catch (error) {
    if (error.code === "MODULE_NOT_FOUND" && request.endsWith(".js") && request.startsWith(".")) {
      const candidate = path.resolve(path.dirname(parent.filename), request.slice(0, -3) + ".ts");
      if (fs.existsSync(candidate)) return candidate;
    }
    throw error;
  }
};
for (const extension of [".ts", ".tsx"]) {
  require.extensions[extension] = function (module, filename) {
    const result = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
      fileName: filename,
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
        esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX },
    });
    module._compile(result.outputText, filename);
  };
}
