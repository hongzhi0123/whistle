var React = require('react');
var Dialog = require('./dialog');
var CloseBtn = require('./close-btn');

var TipsDialog = React.forwardRef(function TipsDialog(props, ref) {
  var dialogRef = React.useRef(null);
  var hideDialogRef = React.useRef(true);
  var _React$useState = React.useState({}),
      state = _React$useState[0],
      setState = _React$useState[1];

  React.useImperativeHandle(ref, function () {
    return {
      show: function (data) {
        hideDialogRef.current = false;
        setState(data);
        dialogRef.current.show();
      },
      hide: function () {
        dialogRef.current.hide();
        hideDialogRef.current = true;
      }
    };
  }, []);

  return (
    <Dialog ref={dialogRef} wstyle="w-dns-servers-dialog w-tips-dialog">
      <div className="modal-header">
        <h4>{state.title}</h4>
        <CloseBtn />
      </div>
      <pre className="modal-body">{state.tips}</pre>
      <div className="modal-footer">
        <button
          type="button"
          className="btn btn-secondary"
          data-bs-dismiss="modal"
        >
          Close
        </button>
        <button
          type="button"
          data-bs-dismiss="modal"
          className="btn btn-primary w-copy-text-with-tips"
          data-clipboard-text={state.dir}
        >
          Copy directory
        </button>
      </div>
    </Dialog>
  );
});

module.exports = TipsDialog;
