var React = require('react');

var CloseBtn = React.memo((props) => {
  var onClick = props.onClick;
  return <button
    type="button"
    className={'close ' + (props.className || '')}
    data-bs-dismiss={onClick ? null : 'modal'}
    onClick={onClick}>&times;</button>;
}, (prevProps, nextProps) => {
  return prevProps.onClick === nextProps.onClick && prevProps.className === nextProps.className;
});

module.exports = CloseBtn;