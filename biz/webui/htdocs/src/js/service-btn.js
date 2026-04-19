var dataCenter = require('./data-center');
var util = require('./util');
var Icon = require('./icon');

function ServiceBtn() {
  const showService = () => {
    util.showService();
  };

  if (!dataCenter.whistleId) {
    return null;
  }
  var hasToken = dataCenter.hasWhistleToken;
  return (
    <a
      onClick={showService}
      className="w-plugins-menu w-service-btn"
      draggable="false"
      title={hasToken ? 'Whistle Service' : 'Whistle Service (not logged in)'}
    >
      <Icon name="cloud" className={hasToken ? '' : 'w-disabled'} />
      Service
    </a>
  );
}

module.exports = ServiceBtn;
