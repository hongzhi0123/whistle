var React = require('react');
var Icon = require('./icon');

var BackToBottomBtn = React.forwardRef(function BackToBottomBtn(props, ref) {
  var btnRef = React.useRef(null);

  React.useImperativeHandle(ref, function () {
    return {
      show: function () {
        if (btnRef.current) {
          btnRef.current.style.display = 'flex';
        }
      },
      hide: function () {
        if (btnRef.current) {
          btnRef.current.style.display = 'none';
        }
      }
    };
  });

  return (
    <div className={'w-back-to-the-bottom' + (props.hide ? ' hide' : '')} ref={btnRef} onClick={props.onClick} title="Back to the bottom">
      <Icon name="arrow-down" />
    </div>
  );
});

module.exports = BackToBottomBtn;

