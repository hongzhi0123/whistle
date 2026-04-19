var React = require('react');
var Icon = require('./icon');

function FbBtn(props) {
  const onForward = () => {
    if (!props.disabledForward && props.onForward) {
      props.onForward();
    }
  };

  const onBack = () => {
    if (!props.disabledBack && props.onBack) {
      props.onBack();
    }
  };

  var disabledForward = props.disabledForward;
  var disabledBack = props.disabledBack;

    return (
      <div className="w-json-bar">
        <Icon
          name="menu-left"
          className={disabledBack ? 'w-disabled' : ''}
          title={disabledBack ? '' : 'Back'}
          onClick={onBack}
        />
        <Icon
          name="menu-right"
          className={disabledForward ? 'w-disabled' : ''}
          title={disabledForward ? '' : 'Forward'}
          onClick={onForward}
        />
      </div>
    );
  }

module.exports = FbBtn;
