var React = require('react');
var util = require('./util');

var HelpIcon = React.memo((props) => {
  var onClick = (e) => {
    if (props.docsUrl) {
      return window.open(util.getDocUrl(props.docsUrl));
    }
    props.onClick && props.onClick(e);
  };

  var className = props.className;
  var name = props['data-name'];
  return <a data-name={name} className={'bi bi-question-circle w-help-icon' + (className ? ' ' + className : '')} onClick={onClick} />;
}, (prevProps, nextProps) => {
  return prevProps.className === nextProps.className && 
         prevProps.docsUrl === nextProps.docsUrl &&
         prevProps.onClick === nextProps.onClick && 
         prevProps['data-name'] === nextProps['data-name'];
});

module.exports = HelpIcon;