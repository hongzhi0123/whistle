var React = require('react');

var ICON_MAP = {
  'ok': 'check',
  'stop': 'x-circle',
  'question-sign': 'question-circle',
  'cloud': 'cloud',
  'arrow-right': 'arrow-right',
  'arrow-left': 'arrow-left',
  'trash': 'trash',
  'minus-sign': 'dash-circle',
  'triangle-right': 'caret-right-fill',
  'plus': 'plus',
  'lock': 'lock',
  'folder-open': 'folder2-open',
  'edit': 'pencil',
  'ban-circle': 'slash-circle',
  'triangle-top': 'caret-up-fill',
  'triangle-bottom': 'caret-down-fill',
  'tree-conifer': 'tree',
  'play': 'play-fill',
  'menu-right': 'chevron-right',
  'menu-left': 'chevron-left',
  'menu-hamburger': 'list',
  'log-in': 'box-arrow-in-right',
  'log-out': 'box-arrow-right',
  'gift': 'gift',
  'folder-close': 'folder2',
  'cog': 'gear'
};

Icon = React.memo(Icon, function(prevProps, nextProps) {
  return prevProps.name === nextProps.name && prevProps.className === nextProps.className
    && prevProps['data-name'] === nextProps['data-name']
    && prevProps['data-clipboard-text'] === nextProps['data-clipboard-text']
    && prevProps.title === nextProps.title
    && prevProps.onClick === nextProps.onClick;
});

function Icon(props) {
  var iconName = ICON_MAP[props.name] || props.name;
  return <span
    className={'bi bi-' + iconName + (props.className ? ' ' + props.className : '')}
    data-name={props['data-name']}
    data-clipboard-text={props['data-clipboard-text']}
    title={props.title}
    onClick={props.onClick}
  />;
}

module.exports = Icon;
