require('../css/service.css');
var React = require('react');
var $ = require('jquery');
var events = require('./events');
var LargeDialog = require('./large-dialog');
var dataCenter = require('./data-center');
var getServiceBridge = require('./bridge').getServiceBridge;
var util = require('./util');

var LOGIN_PATH_RE = /^\/?login(?:\?|$)/;
var bridgeApi;
var serviceApi;

function ServiceDialog() {
  var serviceDialogRef = React.useRef(null);
  var _React$useState = React.useState(0),
      forceUpdate = function () { _React$useState[1](function (c) { return c + 1; }); };

  var getServiceFunc = React.useCallback(function (fn) {
    serviceApi = serviceApi || util.getServiceApi(serviceDialogRef.current.getWindow(), bridgeApi);
    if (!fn || !serviceApi) {
      return serviceApi;
    }
    var f = serviceApi[fn];
    return typeof f === 'function' ? f.bind(serviceApi) : null;
  }, []);

  var hideService = React.useCallback(function () {
    serviceDialogRef.current.hide();
  }, []);

  var showService = React.useCallback(function (_, path) {
    var dialog = serviceDialogRef.current;
    var dialogElem = $('.w-service-dialog');
    if (LOGIN_PATH_RE.test(path)) {
      var showLoginDialog = getServiceFunc('showLoginDialog');
      if (showLoginDialog) {
        showLoginDialog();
        dialogElem.removeClass('w-login-dialog');
        return dialog.show();
      }
      dialogElem.addClass('w-login-dialog');
    } else {
      dialogElem.removeClass('w-login-dialog');
    }
    bridgeApi = bridgeApi || getServiceBridge(hideService);
    dialog.show(util.getServiceUrl(dialog.getWindow(), path, bridgeApi));
  }, []);

  React.useEffect(function () {
    events.on('showService', showService);
    events.on('hideService', hideService);
    var onWhistleIdChanged = function () {
      var onWhistleIdChange = getServiceFunc('onWhistleIdChange');
      onWhistleIdChange && onWhistleIdChange(dataCenter.whistleId);
    };
    var onHasWhistleTokenChanged = function () {
      var onHasWhistleTokenChange = getServiceFunc('onHasWhistleTokenChange');
      if (onHasWhistleTokenChange) {
        var hasToken = dataCenter.hasWhistleToken;
        var dialogElem = $('.w-service-dialog');
        if (hasToken && dialogElem.hasClass('w-login-dialog')) {
          showService();
        }
        onHasWhistleTokenChange(hasToken);
      }
      forceUpdate();
    };
    events.on('whistleIdChanged', onWhistleIdChanged);
    events.on('hasWhistleTokenChanged', onHasWhistleTokenChanged);
    return function () {
      events.off('showService', showService);
      events.off('hideService', hideService);
      events.off('whistleIdChanged', onWhistleIdChanged);
      events.off('hasWhistleTokenChanged', onHasWhistleTokenChanged);
    };
  }, []);

  var className = 'w-service-dialog' + (dataCenter.hasWhistleToken ? '' : ' w-login-dialog');
  return <LargeDialog className={className} ref={serviceDialogRef} hideButton="1" />;
}

module.exports = ServiceDialog;
