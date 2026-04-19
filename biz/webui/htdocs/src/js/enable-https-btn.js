var dataCenter = require('./data-center');
var events = require('./events');
var Icon = require('./icon');
var HelpIcon = require('./help-icon');

function EnableHttpsBtn() {
  const showHttpsSettingsDialog = () => {
    events.trigger('showHttpsSettingsDialog');
  };

  if (dataCenter.isMultiEnv()) {
    return null;
  }
  if (!dataCenter.isCapture) {
    return <Icon name="lock" className="w-enable-https-btn" onClick={showHttpsSettingsDialog} />;
  }
  return <HelpIcon className="w-enable-https-help" docsUrl="faq.html#tunnel-to" />;
}

module.exports = EnableHttpsBtn;
