var React = require('react');
var Dialog = require('./dialog');
var CloseBtn = require('./close-btn');

var DNSDialog = React.forwardRef(function DNSDialog(props, ref) {
  var dialogRef = React.useRef(null);
  var hideDialogRef = React.useRef(true);
  var _React$useState = React.useState({ servers: '' }),
      state = _React$useState[0],
      setState = _React$useState[1];

  function hide() {
    dialogRef.current.hide();
    hideDialogRef.current = true;
  }

  React.useImperativeHandle(ref, function () {
    return {
      show: function (data) {
        if (!data || !data.dns) {
          return;
        }
        hideDialogRef.current = false;
        var servers = data.dns;
        if (!data.doh) {
          servers = data.dns
            .split(',')
            .map(function (dns, i) {
              return 'DNS Server' + (i + 1) + ':  ' + dns;
            })
            .join('\n');
        }
        setState({
          ipv6: data.r6,
          useDefault: data.df,
          servers: servers,
          doh: data.doh
        });
        dialogRef.current.show();
      },
      hide: hide
    };
  }, []);

  var title;
  if (state.doh) {
    title = 'Resolve IP address from follow URL';
  } else {
    title =
      'Resolve ' +
      (state.ipv6 ? 'IPv6' : 'IPv4') +
      ' address from follow DNS servers' +
      (state.useDefault ? ' first' : '');
  }
  return (
    <Dialog ref={dialogRef} wstyle="w-dns-servers-dialog">
      <div className="modal-header">
        {title}
        <CloseBtn />
      </div>
      <pre className="modal-body">{state.servers}</pre>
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
          data-clipboard-text={state.servers}
        >
          Copy
        </button>
      </div>
    </Dialog>
  );
});

module.exports = DNSDialog;
