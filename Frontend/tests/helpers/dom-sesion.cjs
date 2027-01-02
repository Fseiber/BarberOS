/* eslint-disable @typescript-eslint/no-require-imports */
// DOM mínimo de pruebas: usa React DOM real; no simula layout ni un navegador completo.
const path = require('node:path'), Module = require('node:module'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '../../..');
require(path.join(root, 'Backend/tests/helpers/register-typescript.cjs'));
class N {
    constructor(type, name, doc) { this.nodeType = type; this.nodeName = name; this.tagName = type === 1 ? name.toUpperCase() : undefined; this.ownerDocument = doc; this.childNodes = []; this.parentNode = null; this.style = {}; this.attrs = {}; this.namespaceURI = 'http://www.w3.org/1999/xhtml'; this.value = ''; }
    appendChild(n) { if (n.parentNode)
        n.parentNode.removeChild(n); this.childNodes.push(n); n.parentNode = this; return n; }
    removeChild(n) { this.childNodes.splice(this.childNodes.indexOf(n), 1); n.parentNode = null; return n; }
    insertBefore(n, b) { if (n.parentNode)
        n.parentNode.removeChild(n); this.childNodes.splice(this.childNodes.indexOf(b), 0, n); n.parentNode = this; return n; }
    setAttribute(k, v) { this.attrs[k] = String(v); }
    removeAttribute(k) { delete this.attrs[k]; }
    getAttribute(k) { return this.attrs[k] ?? null; }
    setAttributeNS(ns, k, v) { this.setAttribute(k, v); }
    addEventListener() { }
    removeEventListener() { }
    get firstChild() { return this.childNodes[0] ?? null; }
    get lastChild() { return this.childNodes.at(-1) ?? null; }
    get textContent() { return this.nodeType === 3 ? this.nodeValue : this.childNodes.map(x => x.textContent).join(''); }
    set textContent(v) { this.childNodes = []; if (v !== '') {
        const n = new N(3, '#text', this.ownerDocument);
        n.nodeValue = String(v);
        this.appendChild(n);
    } }
    get options() { return descendants(this).filter(x => x.nodeName === 'option'); }
    get selectedOptions() { return this.options.filter(x => x.selected); }
    focus() { }
    getRootNode() { return this.ownerDocument; }
}
const document = new N(9, '#document', null);
document.ownerDocument = document;
document.createElement = (n) => new N(1, n, document);
document.createElementNS = (ns, n) => { const e = document.createElement(n); e.namespaceURI = ns; return e; };
document.createTextNode = (v) => { const e = new N(3, '#text', document); e.nodeValue = String(v); return e; };
document.documentElement = document.createElement('html');
document.body = document.createElement('body');
document.documentElement.appendChild(document.body);
document.activeElement = document.body;
const listeners = new Map();
let now = Date.now();
const originalNow = Date.now;
Date.now = () => now;
let timerId = 0;
const timers = new Map();
function setTimer(fn, delay) { const id = ++timerId; timers.set(id, { fn, at: now + delay }); return id; }
function clearTimer(id) { timers.delete(id); }
const window = { document, Node: N, HTMLElement: N, HTMLIFrameElement: class {
    }, setTimeout: setTimer, clearTimeout: clearTimer, addEventListener: (n, f) => { if (!listeners.has(n))
        listeners.set(n, new Set()); listeners.get(n).add(f); }, removeEventListener: (n, f) => listeners.get(n)?.delete(f), location: { protocol: 'http:' } };
document.defaultView = window;
Object.assign(globalThis, { window, document, HTMLElement: N, Node: N, sessionStorage: { removeItem() { } }, localStorage: { removeItem() { } }, IS_REACT_ACT_ENVIRONMENT: true });
const React = require(path.join(root, 'Frontend/node_modules/react'));
const { createRoot } = require(path.join(root, 'Frontend/node_modules/react-dom/client'));
const user = { id: 'audit-admin', name: 'MOCK', role: { name: 'ADMIN' } };
const barber = { id: 'audit-barber', userId: 'barber-user', displayName: 'MOCK profesional', active: true, version: 1 };
let pending = [], calls = 0, writes = 0, logout = async () => { };
const redirects = [];
const router = { replace: p => redirects.push(p), push: p => redirects.push(p), refresh() { } };
const page = (datos) => ({ datos, paginacion: { totalPaginas: 1, pagina: 1, total: datos.length } });
const api = { autenticacion: { sesionActual: ({ signal }) => { calls++; return new Promise((resolve, reject) => pending.push({ resolve, reject, signal })); }, cerrarSesion: () => { writes++; return logout(); } }, panel: { listarBarberos: async () => page([barber]), agendaBarbero: async () => ({ version: 1, from: '2026-12-16', to: '2027-01-15', intervals: [{ weekday: 1, start: '09:00', end: '13:00' }], blocks: [] }), listarUsuarios: async () => page([]) }, servicios: { listar: async () => page([]) }, barberos: { servicios: async () => [] } };
const { ErrorApi, aErrorApi, generarClaveIdempotencia } = require(path.join(root, 'Frontend/src/lib/api.ts'));
const load = Module._load;
Module._load = function (request, parent, ...args) {
    if (request === 'next/navigation')
        return { useRouter: () => router };
    if (request === 'next/link')
        return { __esModule: true, default: ({ children, ...props }) => React.createElement('a', props, children) };
    if (request === './MarcoPanel')
        return { MarcoPanel: ({ children, cerrarSesion }) => React.createElement('main', null, React.createElement('button', { onClick: cerrarSesion }, 'Salir MOCK'), children) };
    if (request === '@/lib/api')
        return { api, ErrorApi, aErrorApi, generarClaveIdempotencia };
    return load.call(this, request, parent, ...args);
};
function descendants(n) { return [n, ...n.childNodes.flatMap(descendants)]; }
function props(n) { const k = Object.keys(n).find(k => k.startsWith('__reactProps$')); return k ? n[k] : {}; }
let container, renderer, mounts, unmounts;
function find(fn) { return descendants(container).find(n => n.nodeType === 1 && fn(n, props(n))); }
function button(text) { const n = find((n) => n.nodeName === 'button' && n.textContent === text); assert.ok(n, 'button ' + text); return n; }
async function action(fn) { await React.act(async () => { fn(); await Promise.resolve(); }); }
async function respond(value = { datos: user, expiresAt: Date.now() + 3600000 }) { await action(() => { assert.ok(pending.length); pending.shift().resolve(value); }); }
async function focus() { await action(() => { for (const f of [...(listeners.get('focus') ?? [])])
    f(); }); }
const { ProveedorSesion } = require(path.join(root, 'Frontend/src/components/panel/ProveedorSesion.tsx'));
async function mount(Child) { mounts = 0; unmounts = 0; function Tracked() { React.useEffect(() => { mounts++; return () => { unmounts++; }; }, []); return React.createElement(Child); } container = document.createElement('div'); document.body.appendChild(container); renderer = createRoot(container); await action(() => renderer.render(React.createElement(ProveedorSesion, null, React.createElement(Tracked)))); assert.match(container.textContent, /Verificando/); await respond(); }
async function unmount() { await action(() => renderer.unmount()); document.body.removeChild(container); pending = []; redirects.length = 0; logout = async () => { }; assert.equal(timers.size, 0, 'No deben quedar temporizadores tras desmontar'); }
async function advance(ms) { now += ms; await action(() => { for (const [id, timer] of [...timers]) {
    if (timer.at <= now) {
        timers.delete(id);
        timer.fn();
    }
} }); }
function input(id) { const n = find((n, p) => p.id === id); assert.ok(n, 'input ' + id); return n; }
async function change(n, value) { await action(() => props(n).onChange({ target: { value } })); }
function current() { return { mounts, unmounts, calls, writes, pending, redirects }; }
function restoreClock() { Date.now = originalNow; }
module.exports = { React, api, user, ErrorApi, action, respond, focus, mount, unmount, find, props, button, input, change, advance, current, restoreClock,
    setLogout: fn => { logout = fn; }, requireSource: file => require(path.join(root, 'Frontend/src', file)) };
