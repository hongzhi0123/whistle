var React = require('react');
var Dialog = require('./dialog');
var CloseBtn = require('./close-btn');

var CookiesDialog = React.forwardRef(function CookiesDialog(props, ref) {
  var dialogRef = React.useRef(null);
  var hideDialogRef = React.useRef(true);
  var _React$useState = React.useState({ cookies: [] }),
      state = _React$useState[0],
      setState = _React$useState[1];

  function hide() {
    dialogRef.current.hide();
    hideDialogRef.current = true;
  }

  function insert(e) {
    var i = e.target.getAttribute('data-index');
    var cookie = state.cookies[i];
    cookie && props.onInsert(cookie, true);
    hide();
  }

  React.useImperativeHandle(ref, function () {
    return {
      show: function (cookies) {
        dialogRef.current.show();
        hideDialogRef.current = false;
        setState({ cookies: cookies || [] });
      },
      hide: hide
    };
  }, []);

  var cookies = state.cookies;
  return (
    <Dialog ref={dialogRef} wstyle="w-com-cookies-dialog">
      <div className="modal-body">
        <CloseBtn onClick={hide} />
        <table className="table">
          <thead>
            <th className="w-com-cookie-order">#</th>
            <th className="w-com-cookie-value">Cookie</th>
            <th className="w-com-cookie-operation">Operation</th>
          </thead>
          <tbody className="w-hover-body">
            {cookies.map(function (cookie, i) {
              return (
                <tr>
                  <th className="w-com-cookie-order">{i + 1}</th>
                  <td className="w-com-cookie-value">
                    {cookie}
                  </td>
                  <td className="w-com-cookie-operation">
                    <a
                      className="w-copy-text-with-tips"
                      data-clipboard-text={cookie}
                    >
                      Copy
                    </a>
                    <a
                      data-index={i}
                      onClick={insert}
                    >
                      Insert
                    </a>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="modal-footer">
        <button
          type="button"
          className="btn btn-secondary"
          onClick={hide}
        >
          Close
        </button>
      </div>
    </Dialog>
  );
});

module.exports = CookiesDialog;
