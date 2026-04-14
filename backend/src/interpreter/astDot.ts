import { ASTNode, ProgramNode, CaseClauseNode } from '../ast/nodes';

type VisitNode = ASTNode | CaseClauseNode;

let counter = 0;
const nextId = () => `n${counter++}`;

function escape(s: string): string {
  return String(s)
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\n/g, '\\n');
}

function node(id: string, label: string, shape = 'ellipse'): string {
  return `  ${id} [label="${escape(label)}", shape=${shape}];\n`;
}

function edge(from: string, to: string, label = ''): string {
  return label
    ? `  ${from} -> ${to} [label="${escape(label)}"];\n`
    : `  ${from} -> ${to};\n`;
}

function visit(n: VisitNode, edges: string[], nodes: string[]): string {
  const id = nextId();

  switch (n.type) {
    case 'Program': {
      nodes.push(node(id, 'Program', 'rectangle'));
      (n as ProgramNode).body.forEach(child => {
        const cid = visit(child as ASTNode, edges, nodes);
        edges.push(edge(id, cid));
      });
      break;
    }
    case 'FuncDecl': {
      nodes.push(node(id, `FuncDecl\\n${n.name}`, 'rectangle'));
      n.params.forEach(p => {
        const pid = nextId();
        nodes.push(node(pid, `Param\\n${p.name}: ${p.dataType}`, 'ellipse'));
        edges.push(edge(id, pid, 'param'));
      });
      const bid = visit(n.body as ASTNode, edges, nodes);
      edges.push(edge(id, bid, 'body'));
      break;
    }
    case 'StructDecl': {
      nodes.push(node(id, `StructDecl\\n${n.name}`, 'rectangle'));
      n.fields.forEach(f => {
        const fid = nextId();
        nodes.push(node(fid, `Field\\n${f.name}: ${f.dataType}`, 'ellipse'));
        edges.push(edge(id, fid));
      });
      break;
    }
    case 'Block': {
      nodes.push(node(id, 'Block', 'rectangle'));
      n.body.forEach(s => {
        const sid = visit(s as ASTNode, edges, nodes);
        edges.push(edge(id, sid));
      });
      break;
    }
    case 'VarDecl': {
      nodes.push(node(id, `VarDecl\\n${n.id}: ${n.dataType}`, 'rectangle'));
      if (n.value) {
        const vid = visit(n.value as ASTNode, edges, nodes);
        edges.push(edge(id, vid, '='));
      }
      break;
    }
    case 'ShortDecl': {
      nodes.push(node(id, `ShortDecl\\n${n.id}`, 'rectangle'));
      const vid = visit(n.value as ASTNode, edges, nodes);
      edges.push(edge(id, vid, ':='));
      break;
    }
    case 'Assignment': {
      nodes.push(node(id, 'Assign', 'rectangle'));
      const tid = visit(n.target as ASTNode, edges, nodes);
      const vid = visit(n.value as ASTNode, edges, nodes);
      edges.push(edge(id, tid, 'target'));
      edges.push(edge(id, vid, 'value'));
      break;
    }
    case 'CompoundAssign': {
      nodes.push(node(id, `CompoundAssign\\n${n.id} ${n.op}`, 'rectangle'));
      const vid = visit(n.value as ASTNode, edges, nodes);
      edges.push(edge(id, vid));
      break;
    }
    case 'IfStmt': {
      nodes.push(node(id, 'IfStmt', 'diamond'));
      const cid = visit(n.condition as ASTNode, edges, nodes);
      edges.push(edge(id, cid, 'cond'));
      const tid2 = visit(n.then as ASTNode, edges, nodes);
      edges.push(edge(id, tid2, 'then'));
      n.elseIfs.forEach((ei, i) => {
        const ecid = visit(ei.condition as ASTNode, edges, nodes);
        const ebid = visit(ei.body as ASTNode, edges, nodes);
        edges.push(edge(id, ecid, `elseif${i+1}_cond`));
        edges.push(edge(id, ebid, `elseif${i+1}_body`));
      });
      if (n.else) {
        const eid = visit(n.else as ASTNode, edges, nodes);
        edges.push(edge(id, eid, 'else'));
      }
      break;
    }
    case 'ForStmt': {
      nodes.push(node(id, `ForStmt\\n${n.form}`, 'diamond'));
      if (n.init) edges.push(edge(id, visit(n.init as ASTNode, edges, nodes), 'init'));
      if (n.condition) edges.push(edge(id, visit(n.condition as ASTNode, edges, nodes), 'cond'));
      if (n.post) edges.push(edge(id, visit(n.post as ASTNode, edges, nodes), 'post'));
      if (n.iterable) edges.push(edge(id, visit(n.iterable as ASTNode, edges, nodes), 'range'));
      edges.push(edge(id, visit(n.body as ASTNode, edges, nodes), 'body'));
      break;
    }
    case 'SwitchStmt': {
      nodes.push(node(id, 'SwitchStmt', 'diamond'));
      edges.push(edge(id, visit(n.expr as ASTNode, edges, nodes), 'expr'));
      n.cases.forEach(c => {
        const cid = visit(c as VisitNode, edges, nodes);
        edges.push(edge(id, cid));
      });
      break;
    }
    case 'CaseClause': {
      const lbl = n.isDefault ? 'default' : 'case';
      nodes.push(node(id, lbl, 'rectangle'));
      if (n.value) edges.push(edge(id, visit(n.value as ASTNode, edges, nodes), 'val'));
      n.body.forEach(s => edges.push(edge(id, visit(s as VisitNode, edges, nodes))));
      break;
    }
    case 'ReturnStmt': {
      nodes.push(node(id, 'ReturnStmt', 'rectangle'));
      if (n.value) edges.push(edge(id, visit(n.value as ASTNode, edges, nodes)));
      break;
    }
    case 'BreakStmt':
      nodes.push(node(id, 'break', 'rectangle'));
      break;
    case 'ContinueStmt':
      nodes.push(node(id, 'continue', 'rectangle'));
      break;
    case 'ExprStmt': {
      nodes.push(node(id, 'ExprStmt', 'rectangle'));
      edges.push(edge(id, visit(n.expr as ASTNode, edges, nodes)));
      break;
    }
    case 'Literal': {
      const lbl = n.dataType === 'string' ? `"${n.value}"` : String(n.value);
      nodes.push(node(id, `${n.dataType}\\n${lbl}`, 'ellipse'));
      break;
    }
    case 'Identifier':
      nodes.push(node(id, `ID\\n${n.name}`, 'ellipse'));
      break;
    case 'BinaryExpr': {
      nodes.push(node(id, n.op, 'ellipse'));
      edges.push(edge(id, visit(n.left as ASTNode, edges, nodes), 'L'));
      edges.push(edge(id, visit(n.right as ASTNode, edges, nodes), 'R'));
      break;
    }
    case 'UnaryExpr': {
      nodes.push(node(id, n.op, 'ellipse'));
      edges.push(edge(id, visit(n.operand as ASTNode, edges, nodes)));
      break;
    }
    case 'FuncCall': {
      nodes.push(node(id, `Call\\n${n.name}`, 'ellipse'));
      n.args.forEach((a, i) => edges.push(edge(id, visit(a as ASTNode, edges, nodes), `a${i}`)));
      break;
    }
    case 'BuiltinCall': {
      nodes.push(node(id, `Builtin\\n${n.name}`, 'ellipse'));
      n.args.forEach((a, i) => edges.push(edge(id, visit(a as ASTNode, edges, nodes), `a${i}`)));
      break;
    }
    case 'SliceExpr': {
      nodes.push(node(id, `Slice\\n[]${n.elementType}`, 'ellipse'));
      n.elements.forEach(e => edges.push(edge(id, visit(e as ASTNode, edges, nodes))));
      break;
    }
    case 'MatrixExpr': {
      nodes.push(node(id, `Matrix\\n[][]${n.elementType}`, 'ellipse'));
      n.rows.forEach((row, ri) => {
        const rid = nextId();
        nodes.push(node(rid, `row${ri}`, 'ellipse'));
        edges.push(edge(id, rid));
        row.forEach(cell => edges.push(edge(rid, visit(cell as ASTNode, edges, nodes))));
      });
      break;
    }
    case 'StructInst': {
      nodes.push(node(id, `StructInst\\n${n.structName}`, 'ellipse'));
      n.fields.forEach(f => {
        const fid = nextId();
        nodes.push(node(fid, `field\\n${f.name}`, 'ellipse'));
        edges.push(edge(id, fid));
        edges.push(edge(fid, visit(f.value as ASTNode, edges, nodes)));
      });
      break;
    }
    case 'IndexAccess': {
      nodes.push(node(id, 'IndexAccess', 'ellipse'));
      edges.push(edge(id, visit(n.object as ASTNode, edges, nodes), 'obj'));
      edges.push(edge(id, visit(n.index as ASTNode, edges, nodes), 'idx'));
      break;
    }
    case 'MatrixAccess': {
      nodes.push(node(id, 'MatrixAccess', 'ellipse'));
      edges.push(edge(id, visit(n.object as ASTNode, edges, nodes), 'obj'));
      edges.push(edge(id, visit(n.row as ASTNode, edges, nodes), 'row'));
      edges.push(edge(id, visit(n.colExpr as ASTNode, edges, nodes), 'col'));
      break;
    }
    case 'AttributeAccess': {
      nodes.push(node(id, `AttrAccess\\n.${n.field}`, 'ellipse'));
      edges.push(edge(id, visit(n.object as ASTNode, edges, nodes), 'obj'));
      break;
    }
    default:
      nodes.push(node(id, `Unknown:${(n as ASTNode).type}`, 'ellipse'));
  }

  return id;
}

export function generateDot(ast: ProgramNode): string {
  counter = 0;
  const nodes: string[] = [];
  const edges: string[] = [];
  visit(ast as unknown as ASTNode, edges, nodes);
  return `digraph AST {\n  rankdir=TB;\n  node [fontname="Helvetica"];\n${nodes.join('')}${edges.join('')}}\n`;
}
