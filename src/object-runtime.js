'use strict';

// Serialized into the browser backend; keep this function self-contained.
function installObjectRuntime({
  objects,
  bindings,
  properties,
  presets,
  positions,
  setProperty,
  refresh,
  setupHover,
  initializers,
  showError,
}) {
  const groups = new Map(),
    originals = new WeakMap(),
    styleStates = new WeakMap();
  const animations = new WeakMap(),
    subscriptions = new WeakMap();
  let ready = false;
  const object = (value) => {
    const element = typeof value === 'string' ? objects.get(value) : value;
    if (!element || ![...objects.values()].includes(element))
      throw new Error('Unknown object: ' + value);
    return element;
  };
  const targets = (value) =>
    groups.has(value)
      ? groups.get(value).map(object)
      : Array.isArray(value)
        ? value.map(object)
        : [object(value)];
  const children = (e) =>
    Array.from(e.children).filter((c) => objects.get(c.id) === c);
  const emit = (e, type) => e.dispatchEvent(new Event(type));
  const snapshot = (e) => ({
    css: e.style.cssText,
    text: e.stuText?.textContent,
    value: e.value,
    checked: e.checked,
    hidden: e.hidden,
    disabled: e.disabled,
    readOnly: e.readOnly,
    presets: e.dataset.presets,
    progress: e.dataset.presets.split(' ').includes('CircularProgress')
      ? {
          value: e.getAttribute('aria-valuenow'),
          max: e.getAttribute('aria-valuemax'),
        }
      : null,
  });
  function remember(e) {
    if (!originals.has(e)) originals.set(e, snapshot(e));
  }
  function write(e, p, v) {
    subscriptions.get(e)?.get(p)?.();
    subscriptions.get(e)?.delete(p);
    setProperty(e, p, () => v);
    bindings.get(e).get(p)();
  }
  function visible(e) {
    return (
      !e.hidden &&
      getComputedStyle(e).display !== 'none' &&
      getComputedStyle(e).visibility !== 'hidden'
    );
  }
  function visibility(e, value) {
    const before = visible(e);
    e.hidden = !value;
    if (before !== visible(e)) emit(e, value ? 'stu-show' : 'stu-hide');
  }
  function move(e, x, y) {
    e.style.position = 'absolute';
    e.style.left = typeof x === 'number' ? x + 'px' : x;
    e.style.top = typeof y === 'number' ? y + 'px' : y;
    e.style.right = 'auto';
    e.style.bottom = 'auto';
  }
  function placeRect(e, x, y) {
    const parent = (e.offsetParent || e.parentElement).getBoundingClientRect();
    move(e, x - parent.left, y - parent.top);
    e.style.transform = 'none';
    const actual = e.getBoundingClientRect();
    e.style.left = parseFloat(e.style.left) + x - actual.left + 'px';
    e.style.top = parseFloat(e.style.top) + y - actual.top + 'px';
  }
  function styles(e, names) {
    const animationStack = (list) =>
      list
        .map((name) => presets[name]?.style?.animation)
        .filter(Boolean)
        .join(';');
    const preserveAnimation =
      animationStack(e.dataset.presets.split(' ')) === animationStack(names);
    const animation = e.style.animation;
    let state = styleStates.get(e);
    if (!state) {
      const names = e.dataset.presets.split(' ').filter(Boolean);
      const keys = new Set(
        names.flatMap((n) => Object.keys(presets[n]?.style || {})),
      );
      const base = document.createElement('div');
      base.style.cssText = e.style.cssText;
      for (const key of keys) base.style[key] = '';
      Object.assign(base.style, e.stuLayout || {});
      state = { base: base.style.cssText, names, keys };
      styleStates.set(e, state);
    }
    for (const name of names) {
      const p = presets[name];
      if (!p) throw new Error('Unknown preset: ' + name);
      if (p.types && !p.types.includes(e.dataset.kind))
        throw new Error(name + ' is incompatible with ' + e.dataset.kind);
    }
    // Restore the pre-command appearance before applying the new ordered stack.
    const current = {};
    for (const key of state.keys) current[key] = '';
    Object.assign(e.style, current);
    const base = document.createElement('div');
    base.style.cssText = state.base;
    for (const key of state.keys) e.style[key] = base.style[key];
    state.keys.clear();
    state.names = names;
    const hover = {};
    for (const name of names) {
      const p = presets[name];
      for (const [key, value] of Object.entries(p.style || {})) {
        e.style[key] = value;
        state.keys.add(key);
      }
      Object.assign(hover, p.hover);
    }
    setupHover(e, hover);
    if (preserveAnimation) e.style.animation = animation;
    Object.assign(e.style, e.stuLayout || {});
    e.dataset.presets = names.join(' ');
  }
  function remove(e) {
    for (const c of children(e)) remove(c);
    bindings.delete(e);
    subscriptions.get(e)?.forEach((fn) => fn());
    objects.delete(e.id);
    e.remove();
  }
  function bind(target, property, get, set) {
    refresh();
    if (
      !Object.hasOwn(properties, property) &&
      !['Text', 'Value', 'Checked', 'Visible', 'Enabled'].includes(property)
    )
      throw new Error('Unknown binding property: ' + property);
    for (const e of targets(target)) {
      remember(e);
      const update = () =>
        property === 'Visible'
          ? visibility(e, !!get())
          : property === 'Enabled'
            ? (e.disabled = !get())
            : writeBound();
      function writeBound() {
        setProperty(e, property, get);
        const apply = bindings.get(e).get(property);
        apply();
        bindings.get(e).set(property, update);
      }
      let entries = bindings.get(e);
      if (!entries) {
        entries = new Map();
        bindings.set(e, entries);
      }
      entries.set(property, update);
      update();
      if (set) {
        const listener = () => {
          if (bindings.get(e)?.get(property) !== update) return;
          set(
            property === 'Checked'
              ? e.checked
              : e.type === 'range' || e.type === 'number'
                ? Number(e.value)
                : e.value,
          );
          refresh();
        };
        e.addEventListener('input', listener);
        e.addEventListener('change', listener);
        let map = subscriptions.get(e);
        if (!map) {
          map = new Map();
          subscriptions.set(e, map);
        }
        map.get(property)?.();
        map.set(property, () => {
          e.removeEventListener('input', listener);
          e.removeEventListener('change', listener);
        });
      }
    }
  }
  function on(target, name, handler) {
    const events = {
      'On-Click': 'click',
      'On-Hover': 'mouseenter',
      'On-Unhover': 'mouseleave',
      'On-Double-Click': 'dblclick',
      'On-Change': 'change',
      'On-Show': 'stu-show',
      'On-Hide': 'stu-hide',
      'On-Create': 'stu-create',
      'On-Resize': 'stu-resize',
      'On-Animation-End': 'animationend',
    };
    for (const e of targets(target)) {
      const listener = () => {
        try {
          handler();
          refresh();
        } catch (error) {
          showError(error);
        }
      };
      e.addEventListener(events[name], listener);
      if (name === 'On-Create') {
        if (ready) queueMicrotask(listener);
        else initializers.push(listener);
      }
      if (name === 'On-Resize') {
        const observer = new ResizeObserver(listener);
        observer.observe(e);
        let map = subscriptions.get(e);
        if (!map) {
          map = new Map();
          subscriptions.set(e, map);
        }
        map.set(Symbol('resize'), () => observer.disconnect());
      }
    }
  }
  function call(name, ...args) {
    refresh();
    if (name === 'XY') return args;
    if (name === 'Exists')
      return (
        objects.has(typeof args[0] === 'string' ? args[0] : args[0]?.id) ||
        groups.has(args[0])
      );
    if (name === 'Get-Object') return objects.get(args[0]) || null;
    if (name === 'Get-All')
      return [...objects.values()].filter((e) => e.dataset.kind === args[0]);
    if (name === 'Get-By-Style')
      return [...objects.values()].filter((e) =>
        e.dataset.presets.split(' ').includes(args[0]),
      );
    if (name === 'Group') {
      groups.set(args[0], args.slice(1).flatMap(targets));
      return groups.get(args[0]);
    }
    const list = targets(args[0]),
      a = args.slice(1);
    const result = list.map((e) => {
      remember(e);
      if (
        Object.hasOwn(properties, name) ||
        ['Text', 'User-Text', 'Checked', 'Value'].includes(name)
      ) {
        if (a.length) {
          write(e, name, a[0]);
          return a[0];
        }
        if (name === 'Text')
          return e.stuText?.textContent ?? e.value ?? e.textContent;
        if (name === 'User-Text') return e.value;
        if (name === 'Checked') return !!e.checked;
        if (name === 'Value')
          return e.dataset.presets.split(' ').includes('CircularProgress')
            ? Number(e.getAttribute('aria-valuenow') || 0)
            : e.value;
        return (
          e.style[properties[name]] || getComputedStyle(e)[properties[name]]
        );
      }
      switch (name) {
        case 'X':
          return e.getBoundingClientRect().x;
        case 'Y':
          return e.getBoundingClientRect().y;
        case 'Type':
          return e.dataset.kind;
        case 'Is-Visible':
          return visible(e);
        case 'Show':
          return visibility(e, true);
        case 'Hide':
          return visibility(e, false);
        case 'Toggle':
          return visibility(e, !visible(e));
        case 'Enable':
          e.disabled = false;
          return;
        case 'Disable':
          e.disabled = true;
          return;
        case 'Focus':
          if (!e.hasAttribute('tabindex')) e.tabIndex = 0;
          e.focus();
          return;
        case 'Unfocus':
          e.blur();
          return;
        case 'Lock':
          e.readOnly = true;
          e.inert = true;
          return;
        case 'Unlock':
          e.readOnly = false;
          e.inert = false;
          return;
        case 'Reset': {
          const s = originals.get(e);
          bindings.delete(e);
          subscriptions.get(e)?.forEach((fn, key, map) => {
            if (typeof key === 'string') {
              fn();
              map.delete(key);
            }
          });
          e.style.cssText = s.css;
          e.dataset.presets = s.presets;
          if (s.progress) {
            for (const [attribute, value] of [
              ['aria-valuenow', s.progress.value],
              ['aria-valuemax', s.progress.max],
            ]) {
              if (value === null) e.removeAttribute(attribute);
              else e.setAttribute(attribute, value);
            }
          }
          styleStates.delete(e);
          for (const key of [
            'value',
            'checked',
            'hidden',
            'disabled',
            'readOnly',
          ])
            if (s[key] !== undefined) e[key] = s[key];
          if (s.text !== undefined) write(e, 'Text', s.text);
          e.inert = false;
          return;
        }
        case 'Move':
          if (a.length === 1) {
            const p = positions[a[0]];
            if (!p) throw new Error('Unknown position: ' + a[0]);
            move(e, p.x + '%', p.y + '%');
            e.style.transform = 'translate(-' + p.x + '%, -' + p.y + '%)';
          } else move(e, a[0], a[1]);
          return;
        case 'Move-X':
          e.style.position = 'absolute';
          e.style.left = typeof a[0] === 'number' ? a[0] + 'px' : a[0];
          return;
        case 'Move-Y':
          e.style.position = 'absolute';
          e.style.top = typeof a[0] === 'number' ? a[0] + 'px' : a[0];
          return;
        case 'Offset':
          e.style.translate = a
            .map((v) => (typeof v === 'number' ? v + 'px' : v))
            .join(' ');
          return;
        case 'Center':
          move(e, '50%', '50%');
          e.style.transform = 'translate(-50%, -50%)';
          return;
        case 'Move-To':
        case 'Move-Above':
        case 'Move-Below': {
          const r = object(a[0]).getBoundingClientRect();
          placeRect(
            e,
            r.left,
            r.top +
              (name === 'Move-Above'
                ? -e.getBoundingClientRect().height
                : name === 'Move-Below'
                  ? r.height
                  : 0),
          );
          return;
        }
        case 'Swap-Position': {
          const other = object(a[0]),
            r = e.getBoundingClientRect(),
            s = other.getBoundingClientRect();
          placeRect(e, s.left, s.top);
          placeRect(other, r.left, r.top);
          return;
        }
        case 'Delete':
          remove(e);
          return;
        case 'Clone': {
          if (objects.has(a[0]))
            throw new Error('Duplicate object ID: ' + a[0]);
          const clone = e.cloneNode(true);
          const originalsList = [e, ...e.querySelectorAll('[id]')],
            clones = [clone, ...clone.querySelectorAll('[id]')];
          const ids = originalsList.map((item, i) =>
            i ? a[0] + '-' + item.id : a[0],
          );
          if (ids.some((id) => objects.has(id)))
            throw new Error('Duplicate cloned object ID');
          clones.forEach((c, i) => {
            c.id = ids[i];
            objects.set(c.id, c);
            if (originalsList[i].stuText) c.stuText = c.querySelector('span');
          });
          e.parentElement.append(clone);
          return clone;
        }
        case 'Rename':
          if (objects.has(a[0]))
            throw new Error('Duplicate object ID: ' + a[0]);
          objects.delete(e.id);
          e.id = a[0];
          objects.set(e.id, e);
          return e;
        case 'Replace': {
          const other = object(a[0]);
          if (e === other || e.contains(other) || other.contains(e))
            throw new Error('Replace requires unrelated objects');
          e.replaceWith(other);
          remove(e);
          return other;
        }
        case 'Move-Into':
          object(a[0]).append(e);
          return;
        case 'Add-Child':
          e.append(object(a[0]));
          return;
        case 'Remove-Child': {
          const child = object(a[0]);
          if (child.parentElement !== e)
            throw new Error('Object is not a child');
          child.remove();
          return;
        }
        case 'Clear-Children':
          children(e).forEach(remove);
          return;
        case 'Child-Count':
          return children(e).length;
        case 'Get-Child':
          return children(e)[a[0]] || null;
        case 'Has-Style':
          return e.dataset.presets.split(' ').includes(a[0]);
        case 'Add-Style':
          return styles(e, [
            ...new Set([...e.dataset.presets.split(' ').filter(Boolean), ...a]),
          ]);
        case 'Remove-Style':
          return styles(
            e,
            e.dataset.presets.split(' ').filter((n) => n && !a.includes(n)),
          );
        case 'Toggle-Style':
          return call(
            call('Has-Style', e, a[0]) ? 'Remove-Style' : 'Add-Style',
            e,
            ...a,
          );
        case 'Clear-Styles':
          return styles(e, []);
        case 'Set-Styles':
          return styles(e, a);
        case 'Copy-Style':
          e.style.cssText = object(a[0]).style.cssText;
          e.dataset.presets = object(a[0]).dataset.presets;
          styleStates.delete(e);
          return;
        case 'Reset-Style':
          for (const key of bindings.get(e)?.keys() || [])
            if (Object.hasOwn(properties, key)) bindings.get(e).delete(key);
          e.style.cssText = originals.get(e).css;
          e.dataset.presets = originals.get(e).presets;
          styleStates.delete(e);
          return;
        case 'Add-Hover-Style':
        case 'Add-Focus-Style': {
          const p = presets[a[0]];
          if (!p) throw new Error('Unknown preset: ' + a[0]);
          const style = p.styles || p.style;
          let saved;
          const start = name === 'Add-Hover-Style' ? 'mouseenter' : 'focusin',
            end = name === 'Add-Hover-Style' ? 'mouseleave' : 'focusout';
          e.addEventListener(start, () => {
            saved = {};
            for (const k of Object.keys(style)) saved[k] = e.style[k];
            Object.assign(e.style, style);
          });
          e.addEventListener(end, () => {
            if (saved) Object.assign(e.style, saved);
          });
          return;
        }
        case 'Rotate':
          e.style.rotate = typeof a[0] === 'number' ? a[0] + 'deg' : a[0];
          return;
        case 'Scale':
          e.style.scale = a[0];
          return;
        case 'Animate': {
          const p = presets[a[0]],
            animation = (p?.styles || p?.style)?.animation;
          if (!animation) throw new Error('Unknown animation: ' + a[0]);
          e.style.animation = 'none';
          void e.offsetWidth;
          e.style.animation = animation;
          e.style.animationDuration = a[1];
          return;
        }
        case 'Stop-Animation':
          e.style.animation = 'none';
          animations.get(e)?.cancel();
          return;
        case 'Pause-Animation':
          e.style.animationPlayState = 'paused';
          animations.get(e)?.pause();
          return;
        case 'Resume-Animation':
          e.style.animationPlayState = 'running';
          animations.get(e)?.play();
          return;
        case 'Animate-To': {
          const duration =
            parseFloat(a[1]) * (String(a[1]).endsWith('ms') ? 1 : 1000);
          if (
            !Array.isArray(a[0]) ||
            a[0].length !== 2 ||
            !Number.isFinite(duration) ||
            duration < 0
          )
            throw new Error('Invalid Animate-To arguments');
          const from = {
            left: getComputedStyle(e).left,
            top: getComputedStyle(e).top,
          };
          move(e, ...a[0]);
          const animation = e.animate(
            [from, { left: e.style.left, top: e.style.top }],
            {
              duration: window.matchMedia?.('(prefers-reduced-motion: reduce)')
                .matches
                ? 0
                : duration,
            },
          );
          animations.set(e, animation);
          animation.onfinish = () => emit(e, 'animationend');
          return;
        }
        case 'Unbind':
          bindings.get(e)?.delete(a[0]);
          subscriptions.get(e)?.get(a[0])?.();
          return;
        case 'Overlaps': {
          const r = e.getBoundingClientRect(),
            s = object(a[0]).getBoundingClientRect();
          return (
            r.left < s.right &&
            r.right > s.left &&
            r.top < s.bottom &&
            r.bottom > s.top
          );
        }
        case 'Distance-To': {
          const r = e.getBoundingClientRect(),
            s = object(a[0]).getBoundingClientRect();
          return Math.hypot(
            r.x + r.width / 2 - s.x - s.width / 2,
            r.y + r.height / 2 - s.y - s.height / 2,
          );
        }
        default:
          throw new Error('Unknown object command: ' + name);
      }
    });
    return list.length === 1 ? result[0] : result;
  }
  return {
    call,
    bind,
    on,
    capture() {
      for (const e of objects.values()) remember(e);
      ready = true;
    },
  };
}

const commands =
  'Text User-Text Checked Value X Y Type Is-Visible Show Hide Toggle Enable Disable Focus Unfocus Lock Unlock Reset Move Move-X Move-Y Offset Center Move-To Move-Above Move-Below Swap-Position Delete Clone Rename Replace Move-Into Add-Child Remove-Child Clear-Children Child-Count Get-Child Add-Style Remove-Style Toggle-Style Has-Style Clear-Styles Set-Styles Copy-Style Reset-Style Add-Hover-Style Add-Focus-Style Animate Rotate Scale Stop-Animation Pause-Animation Resume-Animation Animate-To Unbind Exists Get-Object Get-All Get-By-Style Group Overlaps Distance-To XY'.split(
    ' ',
  );
const arities = {};
for (const name of commands) arities[name] = [1];
for (const name of 'Text Checked Value'.split(' ')) arities[name] = [1, 2];
for (const name of 'Move-X Move-Y Move-To Move-Above Move-Below Swap-Position Clone Rename Replace Move-Into Add-Child Remove-Child Get-Child Add-Style Remove-Style Toggle-Style Has-Style Copy-Style Add-Hover-Style Add-Focus-Style Rotate Scale Unbind Overlaps Distance-To XY'.split(
  ' ',
))
  arities[name] = [2];
for (const name of ['Offset', 'Animate', 'Animate-To']) arities[name] = [3];
arities.Move = [2, 3];
arities.Group = null;
arities['Set-Styles'] = null;
module.exports = { installObjectRuntime, commands, arities };
