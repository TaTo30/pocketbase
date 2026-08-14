const wasmBase = "/libs/syntaqlite/wasm/"

window.app.lsp = window.app.lsp || {};
window.app.lsp.sql = window.app.lsp.sql || {}
window.app.lsp.id = window.app.lsp.id || 0

const syntaqlite = window.syntaqlite
let engine = null
let ddl = ""

// Initialize the LSP server 
if (!syntaqlite) {
  console.warn("Syntaqlite not found, autocompletion for sql will not work")
} else {
  engine = new syntaqlite.Engine({
    runtimeJsPath: new URL(wasmBase + "syntaqlite-runtime.js", location.origin).href
  })
  await engine.load()
  await new syntaqlite.DialectManager({
    presets: [{
      id: "sqlite",
      label: "SQLite",
      wasmUrl: new URL(wasmBase + "syntaqlite-sqlite.wasm", location.origin).href,
      symbol: "syntaqlite_sqlite_dialect_template"
    }]
  }).loadDefault(engine) 

  app.pb.sql.run("SELECT sql FROM sqlite_schema WHERE sql IS NOT NULL")
    .then(res => {
      const rows = res.rows.map(row => row[0] + ";")
      ddl = rows.join("\n")
    })
}

// Sessions should be stored in this structure:
// {
//   [sessionId]: {
//     initialized: false, -- whether the session has been initialized
//     version: "" -- history versiion of the file, each time the file is changed, the version is incremented
//   }
// }
app.lsp.sql.sessions = {}
app.lsp.sql.engine = engine

// Load the DDL from the database and store it in a variable for use in the LSP

function send(method, params, data = {}){
  return engine.lspMessage({
    jsonrpc: "2.0",
    method,
    params,
    ...data 
  })
}

function rankCompletions(items, word){
  let label = ""
  if (word.includes(".")) {
    const wordParts = word.split(".")
    word = wordParts.pop()
    label = wordParts.join(".") + "."
  }

  const rankedItems = items.map(item =>{
    const itemLabel = item.label.toLowerCase()
    const wordLower = word.toLowerCase()

    if (itemLabel === wordLower){
      return {rank: 0, value: label + item.label, ...item}
    } else if (itemLabel.startsWith(wordLower)) {
      return {rank: 50, value: label + item.label,  ...item}
    } else if (word.length > 2 && itemLabel.includes(word)) {
      return {rank: 100, value: label + item.label, ...item}
    } else {
      return {rank: -1, value: label + item.label, ...item}
    }
  })

  const suggestions = rankedItems 
    .filter(val => val.rank >= 0)
    .sort((a, b) => a.rank - b.rank || b.kind - a.kind)

  return suggestions
}

app.lsp.sql.completion = function completion(sessionName, text, word, position){
  if (!app.lsp.sql.engine || !app.lsp.sql.engine.ready) {
    console.warn("sqlite lsp is not ready yet")
    return []
  }
  
  const memUri = "inmemory://syntaqlite/" + sessionName
  if (!(sessionName in app.lsp.sql.sessions)) {
    send("initialize", {capabilities: {}}, {id: app.lsp.id++})
    send("initialized", {})
    send("syntaqlite/setSessionContext", {ddl}, {id: app.lsp.id++})
    send("textDocument/didOpen", {
      textDocument: {
        uri: memUri, 
        languageId: "sql", 
        version: 1, 
        text
      }
    })

    app.lsp.sql.sessions[sessionName] = {
      initialized: true,
      version: 1
    }
  } else {
    const version = app.lsp.sql.sessions[sessionName].version++
    send("textDocument/didChange", {
      textDocument: {
        uri: memUri,
        version: version 
      },
      contentChanges: [{ text }]
    })
  }
  
  const items = send(
    "textDocument/completion", 
    {textDocument: {uri: memUri}, position}, 
    {id: app.lsp.id++}
  )

  const suggestions = rankCompletions(items[0].result, word)
  return suggestions 
}
