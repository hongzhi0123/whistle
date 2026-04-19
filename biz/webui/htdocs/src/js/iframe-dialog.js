require('../css/iframe-dialog.css');
var React = require('react');
var Dialog = require('./dialog');
var getBridge = require('./bridge');
var dataCenter = require('./data-center');
var Icon = require('./icon');
var CloseBtn = require('./close-btn');

function onWhistlePluginOptionModalReady(init, win) {
  if (typeof init === 'function') {
    init(getBridge(win));
  }
}

var IframeDialog = React.forwardRef(function IframeDialog(props, ref) {
  var dialogRef = React.useRef(null);
  var hideDialogRef = React.useRef(true);
  var _React$useState = React.useState({}),
      state = _React$useState[0],
      setState = _React$useState[1];

  function hide() {
    dialogRef.current.hide();
    hideDialogRef.current = true;
  }

  React.useImperativeHandle(ref, function () {
    return {
      show: function (plugin) {
        hideDialogRef.current = false;
        setState(plugin);
        setTimeout(function () {
          dialogRef.current.show();
        }, 0);
      },
      hide: hide
    };
  }, []);

  var disabled = state.disabled;
  var name = state.name;
  var url = state.url;
  var favicon = state.favicon ? <img src={state.favicon} /> : null;
  var className = 'w-plugins-tab inline-align-items' + (disabled ? ' w-plugin-tab-disabled' : '');

  window.onWhistlePluginOptionModalReady = onWhistlePluginOptionModalReady;

  return (
    <Dialog ref={dialogRef} wstyle="w-iframe-dialog" width={state.width || 'max(calc(100% - 240px), 720px)'}>
      <div className="modal-header">
        <h4>
          <span className={className}>
            {disabled ? <Icon data-name={name} name="ban-circle" /> : favicon}
            {name || 'Untitled'}
          </span>
        </h4>
        <CloseBtn />
      </div>
      <div className="modal-body w-fix-drag" style={{height: state.height || 'max(calc(100vh - 120px), 600px)'}}>
        <iframe src={url} onLoad={dataCenter.handleIframeLoad} />
      </div>
    </Dialog>
  );
});

module.exports = IframeDialog;
