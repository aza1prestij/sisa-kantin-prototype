/* dc-lite: a tiny renderer for the Sisa Kantin prototype screens.
   Supports {{ path }} holes, <sc-for list as>, <sc-if value>, and on* handlers. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DCLite = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  function esc(v) {
    return String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function lookup(scope, path) {
    if (path === 'true') return true;
    if (path === 'false') return false;
    if (/^-?\d+(\.\d+)?$/.test(path)) return Number(path);
    var parts = path.split('.'), v = scope;
    for (var i = 0; i < parts.length; i++) {
      if (v == null) return undefined;
      v = v[parts[i]];
    }
    return v;
  }
  function attr(tagAttrs, name) {
    var m = new RegExp('\\b' + name + '="([^"]*)"').exec(tagAttrs);
    return m ? m[1] : null;
  }
  function holePath(s) {
    var m = /^\{\{\s*([\w.$-]+)\s*\}\}$/.exec((s || '').trim());
    return m ? m[1] : null;
  }
  function renderFlat(text, scope, handlers) {
    // attribute holes first: name="{{ path }}"
    text = text.replace(/\s([a-zA-Z][\w-]*)="\{\{\s*([\w.$-]+)\s*\}\}"/g, function (all, name, path) {
      var v = lookup(scope, path);
      if (/^on[A-Z]/.test(name)) {
        if (typeof v !== 'function') return '';
        handlers.push(v);
        return ' data-dc-on="' + name.slice(2).toLowerCase() + ':' + (handlers.length - 1) + '"';
      }
      if (v === false || v == null) return '';
      if (v === true) return ' ' + name;
      return ' ' + name + '="' + esc(v) + '"';
    });
    // interpolated attribute and text holes
    return text.replace(/\{\{\s*([\w.$-]+)\s*\}\}/g, function (all, path) {
      var v = lookup(scope, path);
      return v == null || typeof v === 'function' ? '' : esc(v);
    });
  }
  function findClose(tpl, from, tag) {
    var open = new RegExp('<' + tag + '\\b|</' + tag + '>', 'g');
    open.lastIndex = from;
    var depth = 1, m;
    while ((m = open.exec(tpl))) {
      if (m[0].charAt(1) === '/') { depth--; if (depth === 0) return m.index; }
      else depth++;
    }
    throw new Error('Unclosed <' + tag + '>');
  }
  function render(tpl, scope, handlers) {
    var out = '', pos = 0, re = /<(sc-for|sc-if)\b([^>]*)>/g, m;
    while ((m = re.exec(tpl))) {
      out += renderFlat(tpl.slice(pos, m.index), scope, handlers);
      var tag = m[1], start = m.index + m[0].length, end = findClose(tpl, start, tag);
      var inner = tpl.slice(start, end);
      if (tag === 'sc-for') {
        var list = lookup(scope, holePath(attr(m[2], 'list'))) || [];
        var as = attr(m[2], 'as') || 'item';
        for (var i = 0; i < list.length; i++) {
          var child = Object.create(scope);
          child[as] = list[i];
          child.$index = i;
          out += render(inner, child, handlers);
        }
      } else {
        if (lookup(scope, holePath(attr(m[2], 'value')))) out += render(inner, scope, handlers);
      }
      pos = end + ('</' + tag + '>').length;
      re.lastIndex = pos;
    }
    return out + renderFlat(tpl.slice(pos), scope, handlers);
  }
  function DCLogic(props) { this.props = props || {}; this.state = {}; }
  DCLogic.prototype.setState = function (patch) {
    Object.assign(this.state, typeof patch === 'function' ? patch(this.state) : patch);
    if (this.__rerender) this.__rerender();
  };
  DCLogic.prototype.forceUpdate = function () { if (this.__rerender) this.__rerender(); };
  function mount(el, tpl, Component) {
    var inst = new Component({});
    inst.__rerender = function () {
      var handlers = [];
      el.innerHTML = render(tpl, inst.renderVals(), handlers);
      el.querySelectorAll('[data-dc-on]').forEach(function (node) {
        var spec = node.getAttribute('data-dc-on').split(':');
        node.addEventListener(spec[0], function (e) { handlers[Number(spec[1])](e); });
      });
    };
    inst.__rerender();
    if (inst.componentDidMount) inst.componentDidMount();
    return inst;
  }
  return { render: render, DCLogic: DCLogic, mount: mount };
});
