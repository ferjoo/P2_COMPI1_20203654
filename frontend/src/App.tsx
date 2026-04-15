import { useState, useRef, useEffect, useCallback } from 'react'
import Editor, { type Monaco } from '@monaco-editor/react'
import axios from 'axios'
import { Graphviz as GraphvizModule } from '@hpcc-js/wasm'
import './App.css'

const API = 'http://localhost:3001'

interface ErrorEntry {
  number: number
  description: string
  line: number
  column: number
  type: string
}

interface SymbolEntry {
  id: string
  symbolType: string
  dataType: string
  scope: string
  line: number
  column: number
}

interface ExecuteResult {
  output: string
  errors: ErrorEntry[]
  symbolTable: SymbolEntry[]
  ast: string
}

interface FileTab {
  name: string
  content: string
}

type ActiveReport = 'console' | 'errors' | 'symbols' | 'ast'
type ActiveView  = 'ide' | 'manual-usuario' | 'manual-tecnico'

const STARTER = `func main() {
  fmt.Println("Hola, GoScript!")
}
`

function ManualUsuario() {
  return (
    <div className="manual">
      <h2>¿Qué es GoScript IDE?</h2>
      <p>Entorno de desarrollo web para el lenguaje GoScript (inspirado en Go). Permite escribir, ejecutar y analizar programas directamente en el navegador.</p>

      <h2>Iniciar el sistema</h2>
      <p><strong>Backend</strong></p>
      <pre>{`cd backend/
npm run build:grammar
npx ts-node src/index.ts
# Servidor en http://localhost:3001`}</pre>
      <p><strong>Frontend</strong></p>
      <pre>{`cd frontend/
npm run dev
# App en http://localhost:5173`}</pre>

      <h2>Gestión de archivos</h2>
      <table>
        <thead><tr><th>Botón</th><th>Acción</th></tr></thead>
        <tbody>
          <tr><td>Nuevo</td><td>Crea una nueva pestaña vacía</td></tr>
          <tr><td>Abrir</td><td>Abre un archivo .gst desde el sistema</td></tr>
          <tr><td>Guardar</td><td>Descarga el archivo actual como .gst</td></tr>
          <tr><td>× en pestaña</td><td>Cierra esa pestaña</td></tr>
        </tbody>
      </table>

      <h2>Paneles de resultados</h2>
      <table>
        <thead><tr><th>Panel</th><th>Descripción</th></tr></thead>
        <tbody>
          <tr><td>Consola</td><td>Salida de fmt.Println(...)</td></tr>
          <tr><td>Errores</td><td>Tabla de errores léxicos, sintácticos y semánticos</td></tr>
          <tr><td>Símbolos</td><td>Variables, funciones y structs declarados</td></tr>
          <tr><td>AST</td><td>Árbol sintáctico en formato Graphviz DOT</td></tr>
        </tbody>
      </table>
      <p>Errores por color: <code style={{color:'#ff4444'}}>Léxico</code> · <code style={{color:'#ffe000'}}>Sintáctico</code> · <code style={{color:'#ff8c00'}}>Semántico</code></p>

      <h2>Variables</h2>
      <pre>{`var x int              // declaración sin valor (default: 0)
var y float64 = 3.14   // declaración con valor
z := "GoScript"        // declaración corta`}</pre>

      <h2>Tipos de datos</h2>
      <div className="manual-grid">
        <div className="manual-card"><strong>int</strong><code>42</code></div>
        <div className="manual-card"><strong>float64</strong><code>3.14</code></div>
        <div className="manual-card"><strong>string</strong><code>"hola"</code></div>
        <div className="manual-card"><strong>bool</strong><code>true</code></div>
        <div className="manual-card"><strong>rune</strong><code>'A'</code></div>
      </div>

      <h2>Operadores aritméticos</h2>
      <table>
        <thead><tr><th>Op</th><th>Descripción</th><th>Nota</th></tr></thead>
        <tbody>
          <tr><td>+</td><td>Suma / concatenación</td><td>string + cualquiera → string</td></tr>
          <tr><td>- * /</td><td>Aritmética básica</td><td>int/int = truncado</td></tr>
          <tr><td>%</td><td>Módulo</td><td>solo int % int</td></tr>
          <tr><td>int * string</td><td>Repetición de string</td><td>"ab" * 3 = "ababab"</td></tr>
        </tbody>
      </table>

      <h2>Condicional If</h2>
      <pre>{`if condicion {
  // ...
} else if otraCondicion {
  // ...
} else {
  // ...
}`}</pre>

      <h2>Ciclo For (tres formas)</h2>
      <pre>{`// Forma 1: condición
for x > 0 { x-- }

// Forma 2: clásica
for i := 0; i < 10; i++ {
  fmt.Println(i)
}

// Forma 3: range
for i, v := range miSlice {
  fmt.Println(i, v)
}`}</pre>

      <h2>Switch</h2>
      <pre>{`switch variable {
case 1:
  fmt.Println("uno")
case 2:
  fmt.Println("dos")
default:
  fmt.Println("otro")
}
// Cada case tiene break implícito`}</pre>

      <h2>Funciones</h2>
      <pre>{`func suma(a int, b int) int {
  return a + b
}`}</pre>

      <h2>Structs</h2>
      <pre>{`struct Persona {
  nombre string
  edad   int
}

func main() {
  p := Persona{nombre: "Ana", edad: 25}
  fmt.Println(p.nombre)
  p.edad = 26
}`}</pre>

      <h2>Slices</h2>
      <pre>{`nums := []int{1, 2, 3, 4, 5}
fmt.Println(nums[0])       // acceso
nums[0] = 10               // asignación
nums = append(nums, 6)     // agregar
fmt.Println(len(nums))     // longitud`}</pre>

      <h2>Matrices</h2>
      <pre>{`m := [][]int{{1,2,3},{4,5,6}}
fmt.Println(m[0][1])   // fila 0, columna 1
m[1][2] = 99`}</pre>

      <h2>Funciones built-in</h2>
      <table>
        <thead><tr><th>Función</th><th>Descripción</th><th>Ejemplo</th></tr></thead>
        <tbody>
          <tr><td>fmt.Println(...)</td><td>Imprime en consola</td><td>fmt.Println("hola", 42)</td></tr>
          <tr><td>len(s)</td><td>Longitud de slice o string</td><td>len([]int{"{"}1,2,3{"}"}) → 3</td></tr>
          <tr><td>append(s, v)</td><td>Agrega elemento al slice</td><td>append(nums, 10)</td></tr>
          <tr><td>slices.Index(s, v)</td><td>Índice de un valor (o -1)</td><td>slices.Index(nums, 5)</td></tr>
          <tr><td>strings.Join(s, sep)</td><td>Une strings</td><td>strings.Join(words, ", ")</td></tr>
          <tr><td>strconv.Atoi(s)</td><td>String → int</td><td>strconv.Atoi("42")</td></tr>
          <tr><td>strconv.ParseFloat(s,b)</td><td>String → float64</td><td>strconv.ParseFloat("3.14", 64)</td></tr>
          <tr><td>reflect.TypeOf(v)</td><td>Tipo de un valor</td><td>reflect.TypeOf(42)</td></tr>
        </tbody>
      </table>

      <h2>Ejemplo completo</h2>
      <pre>{`struct Estudiante {
  nombre string
  nota   float64
}

func aprobado(e Estudiante) bool {
  return e.nota >= 60.0
}

func main() {
  estudiantes := []Estudiante{
    {nombre: "Ana",   nota: 85.5},
    {nombre: "Luis",  nota: 45.0},
    {nombre: "María", nota: 70.0},
  }
  for i, est := range estudiantes {
    fmt.Println(est.nombre)
    if aprobado(est) {
      fmt.Println("APROBADO")
    } else {
      fmt.Println("REPROBADO")
    }
  }
}`}</pre>

      <h2>Mensajes de error comunes</h2>
      <table>
        <thead><tr><th>Error</th><th>Causa</th><th>Solución</th></tr></thead>
        <tbody>
          <tr><td>Variable 'x' no declarada</td><td>Uso sin declarar</td><td>Agregar var x tipo o x := valor</td></tr>
          <tr><td>break fuera de ciclo/switch</td><td>break mal ubicado</td><td>Mover dentro de for o switch</td></tr>
          <tr><td>División entre cero</td><td>Divisor es 0</td><td>Verificar el divisor antes</td></tr>
          <tr><td>Índice N fuera de rango</td><td>Índice ≥ len(slice)</td><td>Verificar índice {'<'} len(s)</td></tr>
          <tr><td>Return tipo 'X' no coincide</td><td>Tipo de retorno incorrecto</td><td>Ajustar el valor retornado</td></tr>
          <tr><td>Carácter "X" no pertenece</td><td>Carácter inválido</td><td>Eliminar el carácter X</td></tr>
        </tbody>
      </table>
    </div>
  )
}

function ManualTecnico() {
  return (
    <div className="manual">
      <h2>Información general</h2>
      <table>
        <thead><tr><th>Campo</th><th>Detalle</th></tr></thead>
        <tbody>
          <tr><td>Curso</td><td>Organización de Lenguajes y Compiladores 1</td></tr>
          <tr><td>Proyecto</td><td>Proyecto 2 — Intérprete GoScript</td></tr>
          <tr><td>Semestre</td><td>1er Semestre 2026</td></tr>
          <tr><td>Carnet</td><td>20203654</td></tr>
        </tbody>
      </table>

      <h2>Tecnologías utilizadas</h2>
      <table>
        <thead><tr><th>Componente</th><th>Tecnología</th></tr></thead>
        <tbody>
          <tr><td>Lexer + Parser</td><td>Jison (LALR)</td></tr>
          <tr><td>Backend</td><td>Node.js + Express + TypeScript</td></tr>
          <tr><td>Frontend</td><td>React + TypeScript + Vite</td></tr>
          <tr><td>Editor</td><td>Monaco Editor (@monaco-editor/react)</td></tr>
          <tr><td>AST Visual</td><td>@hpcc-js/wasm (Graphviz WASM)</td></tr>
          <tr><td>HTTP Client</td><td>Axios</td></tr>
          <tr><td>Ejecución TS</td><td>ts-node</td></tr>
        </tbody>
      </table>

      <h2>Arquitectura del sistema</h2>
      <pre>{`Frontend (React)
      │  POST /execute { code: string }
      ▼
Backend (Express)
      │
      ├── Jison Lexer
      │     └─ Tokeniza el código fuente
      │         └─ Emite errores léxicos en yy.errors
      │
      ├── Jison Parser (LALR)
      │     └─ Construye el AST
      │         └─ Emite errores sintácticos en yy.parseError
      │
      └── Interpreter (AST Walker)
            ├── Environment (cadena de ámbitos)
            ├── TypeCoercion (tablas de coerción)
            ├── AstDot (generador Graphviz DOT)
            └─ Emite errores semánticos`}</pre>
      <p>Respuesta JSON del API:</p>
      <pre>{`{
  output:      string,       // salida de fmt.Println
  errors:      ErrorEntry[], // léxicos, sintácticos, semánticos
  symbolTable: Symbol[],     // variables, funciones, structs
  ast:         string        // representación DOT de Graphviz
}`}</pre>

      <h2>Estructura de archivos</h2>
      <pre>{`P2_COMPI1_20203654/
├── backend/
│   └── src/
│       ├── grammar/
│       │   ├── goscript.jison   ← Gramática Jison (lexer + parser)
│       │   └── parser.js        ← Parser generado (no editar)
│       ├── ast/
│       │   └── nodes.ts         ← Interfaces TypeScript para nodos AST
│       ├── interpreter/
│       │   ├── environment.ts   ← Clase Environment (ámbitos)
│       │   ├── typeCoercion.ts  ← Tablas de coerción de tipos
│       │   ├── astDot.ts        ← Generador Graphviz DOT
│       │   └── interpreter.ts   ← Intérprete principal + execute()
│       └── index.ts             ← Servidor Express
└── frontend/
    └── src/
        ├── App.tsx              ← Componente principal IDE
        ├── App.css              ← Estilos Matrix
        └── main.tsx`}</pre>

      <h2>Componentes clave</h2>

      <p><strong>Gramática Jison</strong> — <code>goscript.jison</code></p>
      <p>Define lexer + parser LALR. Precedencia de operadores:</p>
      <pre>{`%right    ASSIGN PLUS_ASSIGN MINUS_ASSIGN
%left     OR
%left     AND
%left     EQ NEQ
%left     LT LTE GT GTE
%left     PLUS MINUS
%left     TIMES DIV MOD
%right    NOT UMINUS
%left     LBRACKET DOT`}</pre>
      <p>Se usa <code>range_iterable</code> y <code>cond_expr</code> para evitar la ambigüedad entre <code>ID {"{"}</code> como struct instantiation vs inicio de bloque.</p>

      <p><strong>Environment</strong> — <code>environment.ts</code></p>
      <pre>{`class Environment {
  get(name)      // busca en ámbito actual y padres
  getOwn(name)   // solo ámbito actual (detección de duplicados)
  set(name, v)   // actualiza donde fue declarada
  define(name,v) // declara en ámbito actual
  child(scope)   // crea ámbito hijo
}`}</pre>

      <p><strong>Señales de control de flujo</strong> — <code>interpreter.ts</code></p>
      <pre>{`class ReturnSignal   { constructor(public value: GoValue | null) {} }
class BreakSignal    {}
class ContinueSignal {}`}</pre>

      <p><strong>Coerción de tipos</strong> — <code>typeCoercion.ts</code></p>
      <table>
        <thead><tr><th>Operación</th><th>Tipos</th><th>Resultado</th></tr></thead>
        <tbody>
          <tr><td>+</td><td>string + cualquiera</td><td>string (concatenación)</td></tr>
          <tr><td>+</td><td>int + float64</td><td>float64</td></tr>
          <tr><td>+</td><td>int + rune</td><td>int</td></tr>
          <tr><td>*</td><td>int * string</td><td>string (repetición)</td></tr>
          <tr><td>/</td><td>int / int</td><td>int (truncado)</td></tr>
          <tr><td>%</td><td>int % int</td><td>int</td></tr>
        </tbody>
      </table>

      <p><strong>Validaciones semánticas implementadas</strong></p>
      <table>
        <thead><tr><th>Validación</th></tr></thead>
        <tbody>
          {[
            'Variables no declaradas',
            'Variables duplicadas en el mismo ámbito',
            'Incompatibilidad de tipos en asignaciones',
            'break / continue fuera de ciclos',
            'return con tipo incorrecto',
            '&&, ||, ! con operandos no-bool',
            'Índice de slice de tipo incorrecto',
            'Acceso fuera de rango en slices/matrices',
            'Función no declarada',
            'Argumentos incorrectos en llamadas',
          ].map(v => <tr key={v}><td>{v}</td></tr>)}
        </tbody>
      </table>

      <p><strong>Generador AST DOT</strong> — <code>astDot.ts</code></p>
      <table>
        <thead><tr><th>Tipo de nodo</th><th>Shape</th></tr></thead>
        <tbody>
          <tr><td>Declaraciones / bloques</td><td>rectangle</td></tr>
          <tr><td>Expresiones</td><td>ellipse</td></tr>
          <tr><td>Control de flujo</td><td>diamond</td></tr>
        </tbody>
      </table>

      <h2>API</h2>
      <p><code>POST /execute</code></p>
      <pre>{`// Request
{ "code": "func main() { fmt.Println(\\"Hola!\\") }" }

// Response
{
  "output": "Hola!\\n",
  "errors": [],
  "symbolTable": [{"id":"main","symbolType":"Función",...}],
  "ast": "digraph AST { ... }"
}`}</pre>

      <h2>Tipos de errores</h2>
      <table>
        <thead><tr><th>Tipo</th><th>Descripción</th><th>Color en UI</th></tr></thead>
        <tbody>
          <tr><td>Lexico</td><td>Carácter no reconocido</td><td style={{color:'#ff4444'}}>Rojo</td></tr>
          <tr><td>Sintáctico</td><td>Error de estructura gramatical</td><td style={{color:'#ffe000'}}>Amarillo</td></tr>
          <tr><td>Semántico</td><td>Error de tipos, declaraciones, scoping</td><td style={{color:'#ff8c00'}}>Naranja</td></tr>
        </tbody>
      </table>

      <h2>Prerrequisitos y ejecución</h2>
      <pre>{`# Node.js v20+ para backend, v22+ para frontend
nvm use 20   # backend
nvm use 22   # frontend

# Backend
cd backend && npm install
npm run build:grammar
npx ts-node src/index.ts

# Frontend
cd frontend && npm install
npm run dev`}</pre>
    </div>
  )
}


function ZoomableAst({ svg }: { svg: string }) {
  const [scale, setScale] = useState(1)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const panning = useRef(false)
  const startRef = useRef({ mx: 0, my: 0, ox: 0, oy: 0 })

  const onWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault()
    setScale(s => Math.min(Math.max(s - e.deltaY * 0.001, 0.1), 5))
  }, [])

  const onMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.button !== 0) return
    panning.current = true
    startRef.current = { mx: e.clientX, my: e.clientY, ox: offset.x, oy: offset.y }
    e.currentTarget.setPointerCapture((e.nativeEvent as PointerEvent).pointerId ?? 0)
  }, [offset])

  const onMouseMove = useCallback((e: React.MouseEvent) => {
    if (!panning.current) return
    setOffset({
      x: startRef.current.ox + e.clientX - startRef.current.mx,
      y: startRef.current.oy + e.clientY - startRef.current.my,
    })
  }, [])

  const onMouseUp = useCallback(() => { panning.current = false }, [])

  const reset = useCallback(() => { setScale(1); setOffset({ x: 0, y: 0 }) }, [])

  return (
    <div className="ast-zoom-wrap"
      onWheel={onWheel}
      onMouseDown={onMouseDown}
      onMouseMove={onMouseMove}
      onMouseUp={onMouseUp}
      onMouseLeave={onMouseUp}
    >
      <div className="ast-zoom-controls">
        <button onClick={() => setScale(s => Math.min(s + 0.15, 5))}>+</button>
        <span>{Math.round(scale * 100)}%</span>
        <button onClick={() => setScale(s => Math.max(s - 0.15, 0.1))}>-</button>
        <button onClick={reset}>⌂</button>
      </div>
      <div
        className="ast-zoom-inner"
        style={{ transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})` }}
        dangerouslySetInnerHTML={{ __html: svg }}
      />
    </div>
  )
}

export default function App() {
  const [tabs, setTabs] = useState<FileTab[]>([{ name: 'main.gst', content: STARTER }])
  const [activeTab, setActiveTab] = useState(0)
  const [result, setResult] = useState<ExecuteResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [activeReport, setActiveReport] = useState<ActiveReport>('console')
  const [activeView, setActiveView] = useState<ActiveView>('ide')
  const [currentLine, setCurrentLine] = useState(1)
  const [astSvg, setAstSvg] = useState<string>('')
  const [panelHeight, setPanelHeight] = useState(220)
  const [isDragging, setIsDragging] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const layoutRef = useRef<HTMLDivElement>(null)
  const editorRef = useRef<unknown>(null)
  const dragging = useRef(false)

  const onResizerMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    dragging.current = true
    setIsDragging(true)
    document.body.style.cursor = 'row-resize'
    document.body.style.userSelect = 'none'

    const onMove = (ev: MouseEvent) => {
      if (!dragging.current || !layoutRef.current) return
      const rect = layoutRef.current.getBoundingClientRect()
      const next = rect.bottom - ev.clientY
      setPanelHeight(Math.min(Math.max(next, 80), rect.height - 120))
    }
    const onUp = () => {
      dragging.current = false
      setIsDragging(false)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
  }, [])

  const currentFile = tabs[activeTab]

  useEffect(() => {
    if (!result?.ast) { setAstSvg(''); return; }
    GraphvizModule.load().then(gv => {
      try { setAstSvg(gv.dot(result.ast)) }
      catch { setAstSvg('') }
    })
  }, [result?.ast])

  function updateContent(value: string | undefined) {
    setTabs(prev => prev.map((t, i) => i === activeTab ? { ...t, content: value ?? '' } : t))
  }

  async function handleExecute() {
    setLoading(true)
    setActiveReport('console')
    try {
      const { data } = await axios.post<ExecuteResult>(`${API}/execute`, { code: currentFile.content })
      setResult(data)
      if (data.errors.length > 0) setActiveReport('errors')
    } catch (e) {
      setResult({
        output: '',
        errors: [{ number: 1, description: String(e), line: 0, column: 0, type: 'Semántico' }],
        symbolTable: [],
        ast: '',
      })
      setActiveReport('errors')
    } finally {
      setLoading(false)
    }
  }

  function handleNewFile() {
    const name = `archivo${tabs.length + 1}.gst`
    setTabs(prev => [...prev, { name, content: '' }])
    setActiveTab(tabs.length)
  }

  function handleOpenFile() { fileInputRef.current?.click() }

  function handleFileChosen(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.name.endsWith('.gst')) { alert('Solo se permiten archivos .gst'); return }
    const reader = new FileReader()
    reader.onload = ev => {
      const content = ev.target?.result as string
      const exists = tabs.findIndex(t => t.name === file.name)
      if (exists >= 0) {
        setTabs(prev => prev.map((t, i) => i === exists ? { ...t, content } : t))
        setActiveTab(exists)
      } else {
        setTabs(prev => [...prev, { name: file.name, content }])
        setActiveTab(tabs.length)
      }
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  function handleSaveFile() {
    const blob = new Blob([currentFile.content], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = currentFile.name; a.click()
    URL.revokeObjectURL(url)
  }

  function closeTab(idx: number) {
    if (tabs.length === 1) return
    const newTabs = tabs.filter((_, i) => i !== idx)
    setTabs(newTabs)
    setActiveTab(prev => Math.min(prev, newTabs.length - 1))
  }

  const errorCount = result?.errors.length ?? 0

  return (
    <div className="app">
      {/* ── Topbar ── */}
      <header className="topbar">
        <span className="brand">GoScript</span>
        <nav className="view-tabs">
          <button className={activeView === 'ide' ? 'active' : ''} onClick={() => setActiveView('ide')}>IDE</button>
          <button className={activeView === 'manual-usuario' ? 'active' : ''} onClick={() => setActiveView('manual-usuario')}>Manual de Usuario</button>
          <button className={activeView === 'manual-tecnico' ? 'active' : ''} onClick={() => setActiveView('manual-tecnico')}>Manual Técnico</button>
        </nav>
        {activeView === 'ide' && (
          <div className="actions">
            <button onClick={handleNewFile}>Nuevo</button>
            <button onClick={handleOpenFile}>Abrir</button>
            <button onClick={handleSaveFile}>Guardar</button>
            <div className="divider" />
            <button className="btn-run" onClick={handleExecute} disabled={loading}>
              {loading ? 'Ejecutando…' : '▶ Ejecutar'}
            </button>
          </div>
        )}
        <input ref={fileInputRef} type="file" accept=".gst" style={{ display: 'none' }} onChange={handleFileChosen} />
      </header>

      {activeView !== 'ide' && (
        <div className="manual-page">
          {activeView === 'manual-usuario' ? <ManualUsuario /> : <ManualTecnico />}
        </div>
      )}

      {activeView === 'ide' && <div className="main-layout" ref={layoutRef}>
        {/* ── File tabs ── */}
        <div className="tab-bar">
          {tabs.map((t, i) => (
            <div key={i} className={`file-tab ${i === activeTab ? 'active' : ''}`} onClick={() => setActiveTab(i)}>
              {t.name}
              {tabs.length > 1 && (
                <span className="close-tab" onClick={e => { e.stopPropagation(); closeTab(i) }}>×</span>
              )}
            </div>
          ))}
        </div>

        {/* ── Editor ── */}
        <div className="editor-area" style={{ position: 'relative' }}>
          <div className="status-bar">
            <span>Ln {currentLine}</span>
            <span>{currentFile.name}</span>
          </div>
          <Editor
            height="100%"
            defaultLanguage="go"
            theme="matrix"
            value={currentFile.content}
            onChange={updateContent}
            beforeMount={(monaco: Monaco) => {
              monaco.editor.defineTheme('matrix', {
                base: 'vs-dark',
                inherit: true,
                rules: [
                  { token: '',             foreground: '00cc33' },
                  { token: 'keyword',      foreground: '00ff41', fontStyle: 'bold' },
                  { token: 'string',       foreground: '7ec87e' },
                  { token: 'number',       foreground: '39ff14' },
                  { token: 'comment',      foreground: '1a4d1a', fontStyle: 'italic' },
                  { token: 'type',         foreground: '00e676' },
                  { token: 'identifier',   foreground: '00b33c' },
                  { token: 'delimiter',    foreground: '005c00' },
                  { token: 'operator',     foreground: '00cc33' },
                ],
                colors: {
                  'editor.background':           '#000000',
                  'editor.foreground':           '#00cc33',
                  'editor.lineHighlightBackground': '#050f05',
                  'editor.selectionBackground':  '#003300',
                  'editor.inactiveSelectionBackground': '#001a00',
                  'editorLineNumber.foreground': '#1a4d1a',
                  'editorLineNumber.activeForeground': '#00ff41',
                  'editorCursor.foreground':     '#00ff41',
                  'editor.findMatchBackground':  '#003300',
                  'editorIndentGuide.background1': '#0d2e0d',
                  'editorGutter.background':     '#000000',
                  'scrollbarSlider.background':  '#003300aa',
                  'scrollbarSlider.hoverBackground': '#004d00cc',
                },
              })
            }}
            onMount={editor => {
              editorRef.current = editor
              editor.onDidChangeCursorPosition(e => setCurrentLine(e.position.lineNumber))
            }}
            options={{
              fontSize: 13,
              fontFamily: "'Share Tech Mono', 'JetBrains Mono', 'Cascadia Code', Consolas, monospace",
              minimap: { enabled: false },
              tabSize: 2,
              scrollBeyondLastLine: false,
              renderLineHighlight: 'line',
              lineNumbers: 'on',
              padding: { top: 8 },
              cursorBlinking: 'phase',
              cursorStyle: 'block',
            }}
          />
          {isDragging && (
            <div style={{
              position: 'absolute', inset: 0, zIndex: 100, cursor: 'row-resize',
            }} />
          )}
        </div>

        {/* ── Resizer ── */}
        <div className="resizer" onMouseDown={onResizerMouseDown} />

        {/* ── Bottom panel ── */}
        <div className="bottom-panel" style={{ height: panelHeight }}>
          <div className="report-tabs">
            <button className={activeReport === 'console' ? 'active' : ''} onClick={() => setActiveReport('console')}>
              Consola
            </button>
            <button className={activeReport === 'errors' ? 'active' : ''} onClick={() => setActiveReport('errors')}>
              Errores {errorCount > 0 && <span className="badge">{errorCount}</span>}
            </button>
            <button className={activeReport === 'symbols' ? 'active' : ''} onClick={() => setActiveReport('symbols')}>
              Símbolos
            </button>
            <button className={activeReport === 'ast' ? 'active' : ''} onClick={() => setActiveReport('ast')}>
              AST
            </button>
          </div>

          <div className="report-content">
            {activeReport === 'console' && (
              <pre className="console-output">
                {result?.output || '// La salida aparecerá aquí después de ejecutar'}
              </pre>
            )}

            {activeReport === 'errors' && (
              result?.errors.length
                ? <table className="report-table">
                    <thead>
                      <tr><th>#</th><th>Descripción</th><th>Línea</th><th>Col</th><th>Tipo</th></tr>
                    </thead>
                    <tbody>
                      {result.errors.map(e => (
                        <tr key={e.number} className={`error-row ${e.type.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')}`}>
                          <td>{e.number}</td>
                          <td>{e.description}</td>
                          <td>{e.line}</td>
                          <td>{e.column}</td>
                          <td>{e.type}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                : <p className="empty-msg">
                    {result ? '✓ Sin errores' : 'Ejecuta el código para ver errores.'}
                  </p>
            )}

            {activeReport === 'symbols' && (
              result?.symbolTable.length
                ? <table className="report-table">
                    <thead>
                      <tr><th>ID</th><th>Tipo símbolo</th><th>Tipo dato</th><th>Ámbito</th><th>Línea</th><th>Col</th></tr>
                    </thead>
                    <tbody>
                      {result.symbolTable.map((s, i) => (
                        <tr key={i}>
                          <td>{s.id}</td><td>{s.symbolType}</td><td>{s.dataType}</td>
                          <td>{s.scope}</td><td>{s.line}</td><td>{s.column}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                : <p className="empty-msg">
                    {result ? 'Tabla de símbolos vacía.' : 'Ejecuta el código para ver la tabla de símbolos.'}
                  </p>
            )}

            {activeReport === 'ast' && (
              result?.ast
                ? <>
                    <button className="dot-btn" onClick={() => navigator.clipboard.writeText(result.ast)}>
                      Copiar DOT
                    </button>
                    {astSvg
                      ? <ZoomableAst svg={astSvg} />
                      : <pre className="ast-output">{result.ast}</pre>
                    }
                  </>
                : <p className="empty-msg">Ejecuta el código para ver el AST en formato Graphviz DOT.</p>
            )}

          </div>
        </div>
      </div>}
    </div>
  )
}
