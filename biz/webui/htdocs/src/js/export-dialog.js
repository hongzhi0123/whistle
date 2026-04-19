var React = require('react');
var Dialog = require('./dialog');
var ShareViaUrlBtn = require('./share-via-url-btn');
var util = require('./util');
var CloseBtn = require('./close-btn');

var ExportDialog = React.forwardRef(function ExportDialog(props, ref) {
  var dialogRef = React.useRef(null);
  var inputRef = React.useRef(null);
  var _React$useState = React.useState({ filename: '' }),
      state = _React$useState[0],
      setState = _React$useState[1];

  function getInputValue() {
    return util.formatFilename(inputRef.current.value.trim());
  }

  function getFilename() {
    var name = state.name;
    var suffix = name === 'console' || name === 'server' ? '.log' : '.txt';
    var filename = getInputValue();
    if (filename) {
      if (!/\.(txt|json)/i.test(filename)) {
        filename += suffix;
      }
      return filename;
    }
    switch (name) {
    case 'networkSettings':
      filename = 'network_settings_';
      break;
    case 'composer':
      filename = 'composer_';
      break;
    case 'console':
      filename = 'console_';
      break;
    case 'server':
      filename = 'server_';
      break;
    case 'rulesSettings':
      filename = 'rules_settings_';
      break;
    case 'valuesSettings':
      filename = 'values_settings_';
      break;
    case 'mock':
      filename = 'mock_';
      break;
    default:
      filename = 'network_';
    }
    return filename + util.formatDate() + suffix;
  }

  function hide() {
    dialogRef.current.hide();
  }

  function doExport(e) {
    if (e && e.type !== 'click' && e.keyCode !== 13) {
      return;
    }
    var data = state.data;
    if (typeof data === 'function') {
      data = data();
    }
    hide();
    util.download(data, getFilename());
    inputRef.current.value = '';
  }

  function filterFilename(e) {
    setState(function (prev) {
      return Object.assign({}, prev, { filename: util.formatFilename(e.target.value) });
    });
  }

  function onShare(err) {
    if (!err) {
      hide();
      inputRef.current.value = '';
    }
  }

  React.useImperativeHandle(ref, function () {
    return {
      show: function (name, data) {
        dialogRef.current.show();
        setTimeout(function () {
          var input = inputRef.current;
          input.focus();
          input.select();
        }, 500);
        name = name || 'network';
        setState({
          name: name,
          title: util.getDialogTitle(name, 'Export'),
          showOptions: name === 'network',
          data: data,
          filename: ''
        });
      },
      hide: hide,
      getInputValue: getInputValue,
      getFilename: getFilename
    };
  }, []);

  var showOptions = state.showOptions;

  return (
    <Dialog ref={dialogRef} wstyle={'w-ie-dialog' + (showOptions ? ' w-export-network' : '')}>
      <div className="modal-header">
        <h4>{state.title}</h4>
        <CloseBtn />
      </div>
      <div className="modal-body">
        <input
          ref={inputRef}
          value={state.filename}
          onChange={filterFilename}
          onKeyDown={doExport}
          placeholder="Enter filename (optional)"
          className="form-control"
          maxLength="64"
        />
      </div>
      <div className="modal-footer">
        <button
          type="button"
          className="btn btn-secondary"
          data-bs-dismiss="modal"
        >
          Cancel
        </button>
        <ShareViaUrlBtn type={state.name} data={state.data} getFilename={getInputValue} onComplete={onShare} />
        <button
          type="button"
          className="btn btn-primary w-fmt-btn"
          data-bs-dismiss="modal"
          onClick={doExport}
        >
          Export
        </button>
      </div>
    </Dialog>
  );
});

module.exports = ExportDialog;
