require('../css/props-editor.css');
var React = require('react');
var Dialog = require('./dialog');
var util = require('./util');
var message = require('./message');
var win = require('./win');
var ContextMenu = require('./context-menu');
var Icon = require('./icon');
var CloseBtn = require('./close-btn');

var MAX_FILE_SIZE = 1024 * 1024 * 20;
var MAX_NAME_LEN = 128;
var MAX_VALUE_LEN = 64 * 1024;
var MAX_COUNT = 160;
var index = MAX_COUNT;
var W2_HEADER_RE = /^x-whistle-/;

var highlight = function (name) {
  return name === 'x-forwarded-for' || W2_HEADER_RE.test(name);
};

var PropsEditor = React.forwardRef(function PropsEditor(props, ref) {
  var _React$useState = React.useState({}),
      state = _React$useState[0],
      setState = _React$useState[1];

  var nameRef = React.useRef(null);
  var valueInputRef = React.useRef(null);
  var composerDialogRef = React.useRef(null);
  var readLocalFileRef = React.useRef(null);
  var readLocalFileFormRef = React.useRef(null);
  var contextMenuRef = React.useRef(null);
  var readingRef = React.useRef(false);
  var propsRef = React.useRef(props);
  propsRef.current = props;
  var stateRef = React.useRef(state);
  stateRef.current = state;

  function getValue(name, field) {
    var isHeader = propsRef.current.isHeader;
    var allowUploadFile = propsRef.current.allowUploadFile;
    var decode = isHeader ? util.decodeURIComponentSafe : util.noop;
    var shortName = decode(name.substring(0, MAX_NAME_LEN), isHeader);
    var result = { name: shortName };
    if (allowUploadFile && field && field.value != null) {
      result.value = decode(
        util.toString(field.value).substring(0, MAX_VALUE_LEN),
        isHeader
      );
      result.data = field.data;
      result.size = (field.data && field.data.length) || 0;
      result.type = field.type;
    } else {
      result.value = decode(
        util.toString(field).substring(0, MAX_VALUE_LEN),
        isHeader
      );
    }
    return result;
  }

  function update(data) {
    var modal = {};
    var overflow;
    if (data) {
      var keys = Object.keys(data);
      overflow = keys.length >= MAX_COUNT;
      if (overflow) {
        keys = keys.slice(0, MAX_COUNT);
      }
      keys.forEach(function (name) {
        var value = data[name];
        if (!Array.isArray(value)) {
          modal[name + '_0'] = getValue(name, value);
          return;
        }
        value.forEach(function (val, i) {
          modal[name + '_' + i] = getValue(name, val);
        });
      });
    }
    setState(function (s) {
      return Object.assign({}, s, { modal: modal });
    });
    setTimeout(function () {
      var onUpdate = propsRef.current.onUpdate;
      onUpdate && onUpdate();
    }, 0);
    return overflow;
  }

  function onAdd() {
    if (propsRef.current.disabled) {
      return;
    }
    if (Object.keys(stateRef.current.modal || '').length >= MAX_COUNT) {
      return message.error('Maximum allowed value: ' + MAX_COUNT);
    }
    setState(function (s) {
      return Object.assign({}, s, { data: '' });
    });
    showDialog();
  }

  function clear() {
    if (!Object.keys(stateRef.current.modal || '').length) {
      return;
    }
    setState(function (s) {
      return Object.assign({}, s, { modal: {} });
    });
    setTimeout(function () {
      var onChange = propsRef.current.onChange;
      onChange && onChange();
    }, 0);
  }

  function getFields() {
    var modal = stateRef.current.modal || '';
    return Object.keys(modal).map(function (key) {
      return modal[key];
    });
  }

  function toString() {
    var modal = stateRef.current.modal || '';
    var keys = Object.keys(modal);
    if (propsRef.current.isHeader) {
      return keys
        .map(function (key) {
          var obj = modal[key];
          return obj.name + ': ' + util.encodeNonLatin1Char(obj.value);
        })
        .join('\r\n');
    }
    return keys
      .map(function (key) {
        var obj = modal[key];
        return (
          util.encodeURIComponent(obj.name) +
          '=' +
          util.encodeURIComponent(obj.value)
        );
      })
      .join('&');
  }

  React.useImperativeHandle(ref, function () {
    return {
      update: update,
      onAdd: onAdd,
      clear: clear,
      getFields: getFields,
      toString: toString
    };
  });

  function onEdit(e) {
    if (propsRef.current.disabled) {
      return;
    }
    var name = e.target.getAttribute('data-name');
    var data = stateRef.current.modal[name];
    setState(function (s) {
      return Object.assign({}, s, { data: data });
    });
    showDialog(data);
  }

  function execCallback(e) {
    if (e.target.getAttribute('data-action') === 'callback') {
      propsRef.current.callback();
    }
  }

  function edit(e) {
    var nameInput = nameRef.current;
    var name = nameInput.value.trim();
    if (!name) {
      nameInput.focus();
      return message.error('The name is required');
    }
    var valueInput = valueInputRef.current;
    var value = valueInput.value.trim();
    var curState = stateRef.current;
    var data = curState.data;
    var origName = data.name;
    data.name = name;
    data.data = curState.fileData;
    if (curState.fileData) {
      data.size = curState.fileSize;
      data.value = curState.filename;
      data.type = curState.fileType;
    } else {
      data.value = value;
    }
    propsRef.current.onChange(origName, name);
    setState(function (s) {
      return Object.assign({}, s, {
        fileData: null,
        fileSize: null,
        filename: null,
        fileType: null
      });
    });
    hideDialog();
    nameInput.value = valueInput.value = '';
    execCallback(e);
  }

  function add(e) {
    var nameInput = nameRef.current;
    var name = nameInput.value.trim();
    if (!name) {
      nameInput.focus();
      return message.error('The name is required');
    }
    var valueInput = valueInputRef.current;
    var value = valueInput.value.trim();
    var curState = stateRef.current;
    var modal = curState.modal;
    if (!modal) {
      modal = {};
    }
    modal[name + '_' + ++index] = curState.fileData
      ? {
        name: name,
        value: curState.filename,
        size: curState.fileSize,
        data: curState.fileData,
        type: curState.fileType
      }
      : {
        name: name,
        value: value
      };
    propsRef.current.onChange(name);
    setState(function (s) {
      return Object.assign({}, s, {
        modal: modal,
        fileData: null,
        fileSize: null,
        filename: null,
        fileType: null
      });
    });
    hideDialog();
    nameInput.value = valueInput.value = '';
    execCallback(e);
  }

  function hideDialog() {
    composerDialogRef.current && composerDialogRef.current.hide();
  }

  function showDialog(data) {
    composerDialogRef.current && composerDialogRef.current.show();
    var nameInput = nameRef.current;
    if (data) {
      nameInput.value = data.name || '';
      if (data.data) {
        setState(function (s) {
          return Object.assign({}, s, {
            filename: data.value,
            fileSize: data.size,
            fileData: data.data,
            fileType: data.type
          });
        });
      } else {
        valueInputRef.current.value = data.value || '';
      }
    }
    setTimeout(function () {
      nameInput.select();
      nameInput.focus();
    }, 600);
  }

  function onRemove(e) {
    if (propsRef.current.disabled) {
      return;
    }
    var name = e.target.getAttribute('data-name');
    var opName = propsRef.current.isHeader ? 'header' : 'param';
    var item = stateRef.current.modal[name];
    win.confirm(
      'Do you confirm the deletion of this ' + opName + ' \'' + item.name + '\'?',
      function (sure) {
        if (sure) {
          delete stateRef.current.modal[name];
          propsRef.current.onChange(item.name);
          setState(function (s) {
            return Object.assign({}, s);
          });
        }
      }
    );
  }

  function onUpload() {
    if (!readingRef.current) {
      readLocalFileRef.current && readLocalFileRef.current.click();
    }
  }

  function readLocalFile() {
    var form = new FormData(readLocalFileFormRef.current);
    var file = form.get('localFile');
    if (file.size > MAX_FILE_SIZE) {
      return win.alert('Total file size must not exceed 20MB');
    }
    var modal = stateRef.current.modal || '';
    var size = file.size;
    Object.keys(modal).forEach(function (key) {
      size += modal[key].size;
    });
    if (size > MAX_FILE_SIZE) {
      return win.alert('Total file size must not exceed 20MB');
    }
    readingRef.current = true;
    util.readFile(file, function (data) {
      readingRef.current = false;
      setState(function (s) {
        return Object.assign({}, s, {
          filename: file.name || 'unknown',
          fileData: data,
          fileSize: file.size,
          fileType: file.type
        });
      });
    });
    readLocalFileRef.current.value = '';
  }

  function removeLocalFile(e) {
    setState(function (s) {
      return Object.assign({}, s, {
        filename: null,
        fileData: null
      });
    });
    setTimeout(function () {
      var valueInput = valueInputRef.current;
      if (valueInput) {
        valueInput.select();
        valueInput.focus();
      }
    }, 0);
    e.stopPropagation();
  }

  function onContextMenu(e) {
    util.handlePropsContextMenu(e, contextMenuRef.current);
  }

  var modal = state.modal || '';
  var filename = state.filename;
  var fileSize = state.fileSize;
  var keys = Object.keys(modal);
  var isHeader = props.isHeader;
  var allowUploadFile = props.allowUploadFile;
  var data = state.data || '';
  var text = data ? 'Modify' : 'Add';
  var btnText = text + (isHeader ? ' Header' : ' Param');
  var cbBtnText = props.callback ? text + ' & Send' : null;

  return (
    <div
      className={
        'fill v-box w-props-editor' +
        (props.hide ? ' hide' : '')
      }
      title={props.title}
      onDoubleClick={props.onDoubleClick}
    >
      {keys.length ? (
        <table className="table">
          <tbody onContextMenu={onContextMenu}>
            {keys.map(function (name) {
              var item = modal[name];
              return (
                <tr key={name} data-name={item.name} data-value={item.value}>
                  <th
                    className={
                      isHeader && highlight(item.name) ? 'w-bold' : undefined
                    }
                  >
                    {item.name}
                  </th>
                  <td>
                    <pre>
                      {item.data ? <Icon name="file" /> : undefined}
                      {item.data
                        ? ' [' + util.getSize(item.size) + '] '
                        : undefined}
                      {item.value}
                    </pre>
                  </td>
                  <td className="w-props-ops">
                    <Icon
                      name="edit"
                      className="w-edit-btn"
                      data-name={name}
                      onClick={onEdit}
                      title="Edit"
                    />
                    <Icon
                      name="remove"
                      className="w-del-btn"
                      data-name={name}
                      onClick={onRemove}
                      title="Delete"
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : (
        <button
          onClick={onAdd}
          disabled={props.disabled}
          className={
            'btn btn-primary btn-sm w-add-field' +
            (props.isHeader ? ' w-add-header' : '')
          }
        >
          {props.isHeader ? '+Header' : '+Param'}
        </button>
      )}
      <Dialog ref={composerDialogRef} wstyle="w-com-dialog">
        <div className="modal-body">
          <CloseBtn />
          <label>
            Name:
            <input
              ref={nameRef}
              placeholder="Enter name"
              className="form-control"
              maxLength="128"
            />
          </label>
          <div>
            Value:
            <div
              className={
                allowUploadFile
                  ? 'w-props-editor-upload'
                  : 'w-props-editor-form'
              }
            >
              <div
                onClick={onUpload}
                className={'w-props-editor-file' + (filename ? '' : ' hide')}
                title={filename}
              >
                <CloseBtn className="w-del-btn" onClick={removeLocalFile} />
                <Icon name="file" />
                {' [' + util.getSize(fileSize) + '] '}
                {filename}
              </div>
              <textarea
                ref={valueInputRef}
                maxLength={MAX_VALUE_LEN}
                placeholder="Enter value"
                className={'form-control' + (filename ? ' hide' : '')}
                onKeyDown={util.handleTab}
              />
              <button
                onClick={onUpload}
                className={'btn btn-primary' + (filename ? ' hide' : '')}
              >
                <Icon name="folder-open" />
                Upload
              </button>
            </div>
          </div>
        </div>
        <div className="modal-footer">
          <button
            type="button"
            className="btn btn-secondary"
            data-bs-dismiss="modal"
          >
            Cancel
          </button>
          {
            cbBtnText ?
              <button
                type="button"
                className="btn btn-secondary"
                data-action="callback"
                onClick={data ? edit : add}
              >
                {cbBtnText}
              </button> : null
          }
          <button
            type="button"
            className="btn btn-primary"
            onClick={data ? edit : add}
          >
            {btnText}
          </button>
        </div>
      </Dialog>
      <form
        ref={readLocalFileFormRef}
        encType="multipart/form-data"
        style={{ display: 'none' }}
      >
        <input
          ref={readLocalFileRef}
          onChange={readLocalFile}
          type="file"
          name="localFile"
        />
      </form>
      <ContextMenu ref={contextMenuRef} />
    </div>
  );
});

module.exports = PropsEditor;
