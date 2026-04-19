require('../css/large-dialog.css');
var React = require('react');
var Dialog = require('./dialog');
var events = require('./events');
var dataCenter = require('./data-center');
var CloseBtn = require('./close-btn');

var AccountDialog = React.forwardRef(function AccountDialog(props, ref) {
  var dialogRef = React.useRef(null);
  var iframeRef = React.useRef(null);

  function openInNewWin() {
    events.trigger('openInNewWin');
  }

  React.useImperativeHandle(ref, function () {
    return {
      show: function (url) {
        if (url) {
          var iframe = iframeRef.current;
          iframe.onload = dataCenter.handleIframeLoad;
          if (url === 'editor.html') {
            iframe.setAttribute('data-type', 'fake');
          }
          iframe.src = url;
        }
        dialogRef.current.show();
      },
      hide: function () {
        dialogRef.current.hide();
      },
      getIframe: function () {
        return iframeRef.current;
      },
      getWindow: function () {
        return iframeRef.current.contentWindow;
      }
    };
  }, []);

  var className = props.className;
  var hideButton = props.hideButton;

  return (
    <Dialog ref={dialogRef} wstyle={'w-large-dialog' + (className ? ' ' + className : '')}>
      {hideButton ? null : <a className="w-open-win-btn" onClick={openInNewWin}>Open In New Window</a>}
      <CloseBtn />
      <div className="modal-body w-fix-drag">
        <iframe ref={iframeRef} className="modal-body" />
      </div>
    </Dialog>
  );
});

module.exports = AccountDialog;
