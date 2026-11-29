'use strict';

// Shared by standalone compilation and the VS Code preview. Order matters.
const presets = {};
const AUTO_LAYOUTS = [
  'Auto',
  'auto',
  'phone_auto',
  'ipad_auto',
  'tablet_auto',
  'small_auto',
  'medium_auto',
  'large_auto',
];
const POSITIONS = {
  TL: { x: 0, y: 0 },
  TML: { x: 25, y: 0 },
  TMS: { x: 50, y: 0 },
  TMR: { x: 75, y: 0 },
  TR: { x: 100, y: 0 },
  UTL: { x: 0, y: 25 },
  UML: { x: 25, y: 25 },
  UMS: { x: 50, y: 25 },
  UMR: { x: 75, y: 25 },
  UTR: { x: 100, y: 25 },
  ML: { x: 0, y: 50 },
  MML: { x: 25, y: 50 },
  MS: { x: 50, y: 50 },
  MMR: { x: 75, y: 50 },
  MR: { x: 100, y: 50 },
  LBL: { x: 0, y: 75 },
  LML: { x: 25, y: 75 },
  LMS: { x: 50, y: 75 },
  LMR: { x: 75, y: 75 },
  LBR: { x: 100, y: 75 },
  BL: { x: 0, y: 100 },
  BML: { x: 25, y: 100 },
  BMS: { x: 50, y: 100 },
  BMR: { x: 75, y: 100 },
  BR: { x: 100, y: 100 },
};
const add = (name, style, types, attributes = {}, behavior) =>
  (presets[name] = { style, types, attributes, behavior });
const shadow = '0 8px 24px #0003';
const card = {
  padding: '24px',
  borderRadius: '12px',
  background: '#fff',
  color: '#172033',
};
const groups = {
  Default: { padding: '12px' },
  Minimal: { padding: '4px', border: '0', boxShadow: 'none' },
  Modern: { ...card, fontFamily: 'system-ui', boxShadow: shadow },
  Flat: { boxShadow: 'none', border: '0' },
  Rounded: { borderRadius: '16px' },
  Pill: { borderRadius: '999px' },
  Outline: { background: 'transparent', border: '1px solid currentColor' },
  Glass: {
    background: '#ffffff30',
    backdropFilter: 'blur(12px)',
    border: '1px solid #ffffff50',
  },
  Soft: {
    background: '#eef2ff',
    color: '#334155',
    boxShadow: '0 2px 8px #0001',
  },
  Custom: {},
  Card: card,
  Elevated: { boxShadow: shadow },
  Bordered: { border: '1px solid #94a3b8' },
  Floating: { boxShadow: shadow, margin: '16px' },
  Inset: { boxShadow: 'inset 0 2px 6px #0003' },
  Panel: { ...card, border: '1px solid #cbd5e1' },
  Tile: { ...card, padding: '12px', borderRadius: '4px' },
  Dashboard: { ...card, minHeight: '120px' },
  Widget: { ...card, padding: '16px' },
  Section: { padding: '48px 24px' },
  Primary: { background: '#2563eb', color: 'white', padding: '12px 20px' },
  Secondary: { background: '#e2e8f0', color: '#1e293b' },
  Success: { background: '#15803d', color: 'white' },
  Danger: { background: '#dc2626', color: 'white' },
  Warning: { background: '#facc15', color: '#422006' },
  Dark: { background: '#111827', color: 'white' },
  Light: { background: '#f8fafc', color: '#111827' },
  Ghost: { background: 'transparent', border: '0' },
  LinkButton: {
    background: 'transparent',
    color: '#2563eb',
    textDecoration: 'underline',
  },
  IconButton: { padding: '8px', aspectRatio: '1', borderRadius: '50%' },
  Hero: { fontSize: 'clamp(32px,6vw,64px)', fontWeight: '800' },
  Heading: { fontSize: '32px', fontWeight: '700' },
  Subheading: { fontSize: '24px', fontWeight: '600' },
  Paragraph: { fontSize: '16px', lineHeight: '1.7' },
  Caption: { fontSize: '12px', color: '#64748b' },
  Label: { fontSize: '14px', fontWeight: '600' },
  Quote: {
    borderLeft: '4px solid #6366f1',
    padding: '16px',
    fontStyle: 'italic',
  },
  Code: {
    fontFamily: 'monospace',
    background: '#e2e8f0',
    color: '#0f172a',
    padding: '8px',
  },
  Highlight: { background: '#fef08a', color: '#422006' },
  Muted: { color: '#64748b' },
  Bar: {
    display: 'flex',
    gap: '16px',
    padding: '16px',
    background: '#1e293b',
    color: 'white',
  },
  Nav: { display: 'flex', gap: '16px', padding: '16px' },
  StickyNav: {
    position: 'sticky',
    top: '0',
    zIndex: '10',
    background: '#fff',
    color: '#111827',
  },
  FloatingNav: {
    display: 'flex',
    gap: '16px',
    borderRadius: '20px',
    boxShadow: shadow,
    padding: '16px',
  },
  SidebarNav: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    padding: '16px',
  },
  Tabs: { display: 'flex', gap: '16px', borderBottom: '2px solid #cbd5e1' },
  Breadcrumb: { display: 'flex', gap: '8px', fontSize: '14px' },
  Menu: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    padding: '12px',
  },
  DropdownMenu: { ...card, boxShadow: shadow },
  Dock: {
    display: 'flex',
    gap: '12px',
    padding: '12px',
    borderRadius: '24px',
    background: '#ffffff50',
    backdropFilter: 'blur(12px)',
  },
  StandardInput: {
    padding: '12px',
    border: '1px solid #94a3b8',
    borderRadius: '4px',
  },
  FilledInput: {
    background: '#e2e8f0',
    color: '#0f172a',
    border: '0',
    padding: '12px',
  },
  OutlineInput: {
    background: 'transparent',
    border: '2px solid #64748b',
    padding: '12px',
  },
  RoundedInput: {
    padding: '12px 20px',
    borderRadius: '999px',
    border: '1px solid #94a3b8',
  },
  UnderlineInput: {
    border: '0',
    borderBottom: '2px solid #64748b',
    padding: '12px',
    background: 'transparent',
  },
  SearchInput: { padding: '12px 12px 12px 32px' },
  PasswordInput: { padding: '12px' },
  NumberInput: { padding: '12px' },
  Toggle: {
    appearance: 'none',
    width: '44px',
    height: '24px',
    borderRadius: '999px',
    cursor: 'pointer',
  },
  FormGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    padding: '16px',
  },
  SuccessAlert: { background: '#dcfce7', color: '#166534', padding: '16px' },
  ErrorAlert: { background: '#fee2e2', color: '#991b1b', padding: '16px' },
  WarningAlert: { background: '#fef9c3', color: '#854d0e', padding: '16px' },
  InfoAlert: { background: '#dbeafe', color: '#1e40af', padding: '16px' },
  Toast: {
    ...card,
    position: 'fixed',
    bottom: '24px',
    right: '24px',
    boxShadow: shadow,
    zIndex: '20',
  },
  Badge: {
    display: 'inline-block',
    padding: '2px 8px',
    borderRadius: '999px',
    background: '#2563eb',
    color: 'white',
    fontSize: '12px',
  },
  Chip: {
    display: 'inline-block',
    padding: '6px 12px',
    borderRadius: '999px',
    background: '#e2e8f0',
    color: '#334155',
  },
  Tooltip: { borderBottom: '1px dotted currentColor', cursor: 'help' },
  Skeleton: {
    background: '#cbd5e1',
    minHeight: '24px',
    animation: 'stu-pulse 1.5s infinite',
  },
  Loading: { minHeight: '24px' },
  Gradient: {
    background: 'linear-gradient(135deg,#6366f1,#ec4899)',
    color: 'white',
  },
  Neon: {
    border: '1px solid #22d3ee',
    boxShadow: '0 0 16px #22d3ee',
    color: '#22d3ee',
    background: '#0f172a',
  },
  Glassmorphism: {
    background: '#ffffff30',
    backdropFilter: 'blur(16px)',
    border: '1px solid #ffffff60',
  },
  Neumorphism: {
    background: '#e2e8f0',
    color: '#334155',
    boxShadow: '6px 6px 12px #b8bec7,-6px -6px 12px #fff',
    borderRadius: '16px',
  },
  Retro: {
    background: '#fef3c7',
    color: '#78350f',
    fontFamily: 'monospace',
    border: '2px solid #78350f',
  },
  Brutalist: {
    border: '4px solid black',
    boxShadow: '6px 6px black',
    borderRadius: '0',
    background: '#facc15',
    color: 'black',
  },
  Cyberpunk: {
    background: '#18102e',
    color: '#f0abfc',
    border: '2px solid #22d3ee',
    textShadow: '2px 0 #ec4899',
  },
  Material: { ...card, boxShadow: '0 2px 5px #0004' },
  Metallic: {
    background: 'linear-gradient(135deg,#94a3b8,#f8fafc,#64748b)',
    color: '#0f172a',
  },
  Transparent: { background: 'transparent' },
  DataTable: { borderCollapse: 'collapse', width: '100%' },
  StripedTable: { borderCollapse: 'collapse' },
  CompactTable: { fontSize: '13px' },
  BorderedTable: { border: '1px solid #94a3b8', borderCollapse: 'collapse' },
  StatCard: { ...card, fontSize: '36px', fontWeight: '700' },
  Metric: { fontSize: '28px', fontWeight: '600' },
  ProgressBar: {
    width: '100%',
    height: '16px',
    color: '#2563eb',
    accentColor: 'currentColor',
  },
  CircularProgress: { width: '80px', height: '80px', borderRadius: '50%' },
  Timeline: {
    borderLeft: '3px solid #6366f1',
    paddingLeft: '24px',
    display: 'flex',
    flexDirection: 'column',
    gap: '24px',
  },
  ListItem: { padding: '12px', borderBottom: '1px solid #cbd5e1' },
  HeroSection: {
    padding: '80px 24px',
    textAlign: 'center',
    background: '#eef2ff',
    color: '#1e1b4b',
  },
  Footer: { padding: '32px', background: '#0f172a', color: '#cbd5e1' },
  Header: { padding: '24px', fontWeight: '700' },
  Banner: {
    padding: '16px',
    background: '#2563eb',
    color: 'white',
    textAlign: 'center',
  },
  PricingCard: { ...card, border: '2px solid #6366f1', textAlign: 'center' },
  ProductCard: { ...card, boxShadow: shadow },
  ProfileCard: { ...card, textAlign: 'center' },
  Testimonial: { ...card, fontStyle: 'italic' },
  Gallery: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit,minmax(160px,1fr))',
    gap: '16px',
  },
  FeatureCard: { ...card, borderLeft: '4px solid #6366f1' },
};
for (const [name, style] of Object.entries(groups)) add(name, style);
for (const name of [
  'StandardInput',
  'FilledInput',
  'OutlineInput',
  'RoundedInput',
  'UnderlineInput',
  'SearchInput',
  'PasswordInput',
  'NumberInput',
])
  presets[name].types = ['Editable-Text-Box'];
for (const [name, type] of Object.entries({
  SearchInput: 'search',
  PasswordInput: 'password',
  NumberInput: 'number',
}))
  presets[name].attributes.type = type;
for (const name of [
  'DataTable',
  'StripedTable',
  'CompactTable',
  'BorderedTable',
])
  presets[name].types = ['Table'];
for (const name of ['ProgressBar', 'CircularProgress'])
  presets[name].types = ['Progress'];
presets.Toggle.types = ['CheckBox'];
presets.Toggle.attributes.role = 'switch';
add(
  'Switch',
  { ...groups.Toggle, padding: '0', border: '0' },
  ['CheckBox', 'Switch'],
  { type: 'checkbox', role: 'switch' },
  'Toggle',
);
add(
  'Slider',
  {
    width: '200px',
    color: '#2563eb',
    accentColor: 'currentColor',
    cursor: 'pointer',
  },
  ['Editable-Text-Box', 'Slider'],
  { type: 'range' },
);
add('FadeIn', { animation: 'stu-fade-in .4s ease-out both' });
add('SlideIn', { animation: 'stu-slide-in .4s ease-out both' });
add('Pulse', { animation: 'stu-pulse 1.5s ease-in-out infinite' });
add('Spin', { animation: 'stu-rotate 1s linear infinite' });
const styles = {
  Classic: {
    fontFamily: 'Georgia, serif',
    background: '#faf7ef',
    color: '#332c22',
    border: '1px solid #b8ad96',
  },
  Solid: { background: '#475569', color: 'white', border: '0' },
  Accent: { background: '#7c3aed', color: 'white' },
  Info: { background: '#0284c7', color: 'white' },
  Neutral: { background: '#e5e7eb', color: '#374151' },
  'Extra-Rounded': { borderRadius: '32px' },
  Circle: { borderRadius: '50%', aspectRatio: '1' },
  Square: { borderRadius: '0', aspectRatio: '1' },
  Borderless: { border: '0' },
  'Thin-Border': { border: '1px solid currentColor' },
  'Thick-Border': { border: '4px solid currentColor' },
  'Dashed-Border': { border: '2px dashed currentColor' },
  'Dotted-Border': { border: '2px dotted currentColor' },
  'No-Shadow': { boxShadow: 'none' },
  'Soft-Shadow': { boxShadow: '0 2px 8px #0002' },
  'Medium-Shadow': { boxShadow: shadow },
  'Heavy-Shadow': { boxShadow: '0 16px 40px #0006' },
  'Inner-Shadow': { boxShadow: 'inset 0 2px 6px #0004' },
  'Outer-Shadow': { boxShadow: '0 0 16px #0004' },
  Pressed: { boxShadow: 'inset 0 3px 8px #0005', scale: '.98' },
  Glow: { boxShadow: '0 0 20px #818cf8' },
  Bold: { fontWeight: '700' },
  Italic: { fontStyle: 'italic' },
  Underline: { textDecoration: 'underline' },
  Strike: { textDecoration: 'line-through' },
  Uppercase: { textTransform: 'uppercase' },
  Lowercase: { textTransform: 'lowercase' },
  Capitalize: { textTransform: 'capitalize' },
  Monospace: { fontFamily: 'monospace' },
  'Wide-Text': { letterSpacing: '.12em' },
  'Compact-Text': { letterSpacing: '-.04em' },
  Frosted: {
    background: '#ffffff90',
    backdropFilter: 'blur(20px)',
    color: '#172033',
  },
  Translucent: { background: '#ffffff40' },
  Pixel: {
    fontFamily: 'monospace',
    border: '4px solid currentColor',
    borderRadius: '0',
    imageRendering: 'pixelated',
    boxShadow: '4px 4px currentColor',
  },
  Neumorphic: groups.Neumorphism,
  Tiny: { fontSize: '10px', padding: '2px 4px' },
  Small: { fontSize: '12px', padding: '6px 8px' },
  Medium: { fontSize: '16px', padding: '12px 16px' },
  Large: { fontSize: '20px', padding: '16px 24px' },
  'Extra-Large': { fontSize: '28px', padding: '24px 32px' },
  'Full-Width': { width: '100%', boxSizing: 'border-box' },
  'Full-Height': { height: '100%', boxSizing: 'border-box' },
  Compact: { padding: '4px', gap: '4px' },
  Spacious: { padding: '32px', gap: '24px' },
  'Auto-Fit': {
    width: 'fit-content',
    maxWidth: '100%',
    boxSizing: 'border-box',
  },
  Navbar: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '16px',
    padding: '16px',
    width: '100%',
    boxSizing: 'border-box',
  },
  Dialog: {
    ...card,
    maxWidth: '480px',
    boxShadow: '0 20px 60px #0006',
    border: '1px solid #cbd5e1',
  },
  Container: {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
    padding: '16px',
    boxSizing: 'border-box',
  },
  'Fade-In': presets.FadeIn.style,
  'Fade-Out': { animation: 'stu-fade-out .4s ease-in both' },
  'Slide-Up': presets.SlideIn.style,
  'Slide-Down': { animation: 'stu-slide-down .4s ease-out both' },
  'Slide-Left': { animation: 'stu-slide-left .4s ease-out both' },
  'Slide-Right': { animation: 'stu-slide-right .4s ease-out both' },
  Bounce: { animation: 'stu-bounce 1s ease-in-out infinite' },
  Shake: { animation: 'stu-shake .4s ease-in-out' },
};
for (const [name, style] of Object.entries(styles)) add(name, style);
const hoverStyles = {
  'Hover-Grow': { scale: '1.05' },
  'Hover-Shrink': { scale: '.95' },
  'Hover-Glow': { boxShadow: '0 0 24px #818cf8' },
  'Hover-Lift': { translate: '0 -4px' },
  'Hover-Darken': { filter: 'brightness(.85)' },
  'Hover-Lighten': { filter: 'brightness(1.15)' },
  'Hover-Fade': { opacity: '.6' },
  'Hover-Rotate': { rotate: '5deg' },
  'Hover-Underline': { textDecoration: 'underline' },
  'Hover-Shadow': { boxShadow: '0 12px 28px #0005' },
};
for (const [name, hover] of Object.entries(hoverStyles)) {
  add(name, {
    transition:
      'scale .2s, translate .2s, rotate .2s, filter .2s, opacity .2s, box-shadow .2s',
  });
  presets[name].hover = hover;
}
presets.IconButton.types = ['Button'];
presets.DropdownMenu.types = ['Container', 'SideBar', 'NavBar'];
for (const name of [
  'SearchInput',
  'Toggle',
  'Tooltip',
  'Toast',
  'Skeleton',
  'Loading',
  'CircularProgress',
  'DropdownMenu',
])
  presets[name].behavior = name;

add('Scroll', { overflow: 'auto', maxHeight: '70dvh' }, undefined, {
  tabindex: '0',
  role: 'region',
});
add(
  'Scroll-Y',
  { overflowY: 'auto', overflowX: 'hidden', maxHeight: '70dvh' },
  undefined,
  { tabindex: '0', role: 'region' },
);
add(
  'Scroll-X',
  {
    overflowX: 'auto',
    overflowY: 'hidden',
    display: 'flex',
    flexWrap: 'nowrap',
  },
  undefined,
  { tabindex: '0', role: 'region' },
);

const properties = {
  'Overflow-X': 'overflowX',
  'Overflow-Y': 'overflowY',
  'Scroll-Behavior': 'scrollBehavior',
  'Overscroll-Behavior': 'overscrollBehavior',
  Background: 'background',
  'Background-Image': 'backgroundImage',
  'Background-Size': 'backgroundSize',
  'Background-Position': 'backgroundPosition',
  'Background-Repeat': 'backgroundRepeat',
  Bg: 'background',
  Color: 'color',
  Radius: 'borderRadius',
  Round: 'borderRadius',
  Padding: 'padding',
  Margin: 'margin',
  Gap: 'gap',
  Opacity: 'opacity',
  Display: 'display',
  Alignment: 'textAlign',
  'Text-Align': 'textAlign',
  'Vertical-Align': 'verticalAlign',
  'Line-Height': 'lineHeight',
  'Letter-Spacing': 'letterSpacing',
  'Word-Spacing': 'wordSpacing',
  'Text-Indent': 'textIndent',
  'Text-Overflow': 'textOverflow',
  'Text-Wrap': 'whiteSpace',
  'Text-Shadow': 'textShadow',
  'Font-Style': 'fontStyle',
  'Min-Width': 'minWidth',
  'Max-Width': 'maxWidth',
  'Min-Height': 'minHeight',
  'Max-Height': 'maxHeight',
  'Aspect-Ratio': 'aspectRatio',
  'Z-Index': 'zIndex',
  'Border-Color': 'borderColor',
  'Border-Width': 'borderWidth',
  'Border-Style': 'borderStyle',
  'Padding-Top': 'paddingTop',
  'Padding-Bottom': 'paddingBottom',
  'Padding-Left': 'paddingLeft',
  'Padding-Right': 'paddingRight',
  'Margin-Top': 'marginTop',
  'Margin-Bottom': 'marginBottom',
  'Margin-Left': 'marginLeft',
  'Margin-Right': 'marginRight',
  'Flex-Direction': 'flexDirection',
  'Flex-Wrap': 'flexWrap',
  'Justify-Content': 'justifyContent',
  'Align-Items': 'alignItems',
  'Align-Self': 'alignSelf',
  'Flex-Grow': 'flexGrow',
  'Flex-Shrink': 'flexShrink',
  'Grid-Columns': 'gridTemplateColumns',
  'Grid-Rows': 'gridTemplateRows',
  'Column-Gap': 'columnGap',
  'Row-Gap': 'rowGap',
  'Pointer-Events': 'pointerEvents',
  Visibility: 'visibility',
  Overflow: 'overflow',
  Cursor: 'cursor',
  Transition: 'transition',
  Animation: 'animation',
  Transform: 'transform',
  Border: 'border',
  Width: 'width',
  Height: 'height',
  'Font-Family': 'fontFamily',
  'Font-Size': 'fontSize',
  'Font-Weight': 'fontWeight',
  'Box-Shadow': 'boxShadow',
  'Backdrop-Filter': 'backdropFilter',
};
function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 0; i < a.length; i++) {
    const next = [i + 1];
    for (let j = 0; j < b.length; j++)
      next.push(
        Math.min(next[j] + 1, row[j + 1] + 1, row[j] + (a[i] === b[j] ? 0 : 1)),
      );
    row = next;
  }
  return row[b.length];
}
function resolvePreset(name, type) {
  if (!Object.hasOwn(presets, name)) {
    const nearest = Object.keys(presets).sort(
      (a, b) => distance(name, a) - distance(name, b),
    )[0];
    throw new Error(
      `StuLang Preset Error: Unknown preset: ${name}.${distance(name, nearest) <= 3 ? ` Did you mean: ${nearest}?` : ''}`,
    );
  }
  const preset = presets[name];
  if (preset.types && !preset.types.includes(type))
    throw new Error(
      `StuLang Preset Error: ${name} requires ${preset.types.join(' or ')}; Object Type: ${type}.`,
    );
  return preset;
}
module.exports = {
  presets,
  properties,
  resolvePreset,
  POSITIONS,
  AUTO_LAYOUTS,
};
