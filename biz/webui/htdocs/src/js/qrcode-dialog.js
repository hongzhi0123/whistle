var React = require('react');
var Dialog = require('./dialog');
var QRCodeImg = require('./qrcode');
var Icon = require('./icon');
var CloseBtn = require('./close-btn');

var QRCodeDialog = React.forwardRef(function QRCodeDialog(props, ref) {
  var dialogRef = React.useRef(null);
  var _React$useState = React.useState({}),
      state = _React$useState[0],
      setState = _React$useState[1];

  React.useImperativeHandle(ref, function () {
    return {
      show: function (url) {
        dialogRef.current.show();
        setState({ url: url });
      }
    };
  }, []);

  var url = state.url;

  return (
    <Dialog ref={dialogRef} wstyle="w-qrcode-dialog">
      <div className="modal-body">
        <h4>QR Code</h4>
        <CloseBtn />
        <div className="w-qrcode-url-wrap">
          <input readOnly value={url} />
          <Icon name="copy" className="w-copy-text-with-tips" data-clipboard-text={url} />
        </div>
        <QRCodeImg url={state.url} />
      </div>
      <div className="modal-footer">
        <button
          type="button"
          className="btn btn-secondary"
          data-bs-dismiss="modal"
        >
          Close
        </button>
      </div>
    </Dialog>
  );
});

module.exports = QRCodeDialog;
