var React = require('react');
var Dialog = require('./dialog');
var Textarea = require('./textarea');
var CloseBtn = require('./close-btn');

var TextDialog = React.forwardRef(function TextDialog(props, ref) {
  var dialogRef = React.useRef(null);
  var _React$useState = React.useState({}),
      state = _React$useState[0],
      setState = _React$useState[1];

  React.useImperativeHandle(ref, function () {
    return {
      show: function (value, base64, name) {
        if (value) {
          setState({ value: value, base64: base64, name: name });
          setTimeout(function () {
            dialogRef.current.show();
          }, 0);
        }
      }
    };
  }, []);

  var value = state.value;
  return (
    <Dialog ref={dialogRef} wstyle="w-text-dialog">
      <div className="modal-body">
        <CloseBtn />
        <div
          className="v-box"
          style={{ width: 860, height: 560, marginTop: 22 }}
        >
          <Textarea
            className="fill"
            value={value}
            base64={state.base64}
            defaultName={state.name}
          />
        </div>
      </div>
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
          className="btn btn-primary w-copy-text-with-tips"
          data-clipboard-text={value}
        >
          Copy
        </button>
      </div>
    </Dialog>
  );
});

var TextDialogWrap = React.forwardRef(function TextDialogWrap(props, ref) {
  var textDialogRef = React.useRef(null);

  React.useImperativeHandle(ref, function () {
    return {
      show: function (value, base64, name) {
        textDialogRef.current.show(value, base64, name);
      }
    };
  }, []);

  return <TextDialog ref={textDialogRef} />;
});

module.exports = TextDialogWrap;
