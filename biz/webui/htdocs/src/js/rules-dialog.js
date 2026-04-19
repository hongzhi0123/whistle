var React = require('react');
var ReactDOM = require('react-dom');
var Dialog = require('./dialog');
var dataCenter = require('./data-center');
var Editor = require('./editor');
var storage = require('./storage');
var events = require('./events');
var util = require('./util');
var win = require('./win');
var CloseBtn = require('./close-btn');

var TEMP_FILE_RE = /\btemp\/current_file_hash_placeholder\b/;
var TEMP_FILE_RE_G = /\btemp\/current_file_hash_placeholder\b/g;
var LINE__RE = /^(?:[^\n\r\S]*(```+)[^\n\r\S]*(\S+)[^\n\r\S]*[\r\n]([\s\S]+?)[\r\n][^\n\r\S]*\1\s*|[^\r\n]*)$/gm;

function getName(name) {
  name = name || storage.get('previewRulesName');
  var rulesModal = dataCenter.getRulesModal();
  if (name) {
    if (rulesModal.getItem(name)) {
      return name;
    }
  }
  var names = rulesModal.getSelectedNames();
  for (var i = 0, len = names.length; i < len; i++) {
    name = names[i];
    if (name !== 'Default') {
      return name;
    }
  }
  return 'Default';
}

var RulesDialog = React.forwardRef(function RulesDialog(_, ref) {
  var rulesDialogRef = React.useRef(null);
  var createRulesRef = React.useRef(null);
  var rulesNameInputRef = React.useRef(null);
  var editorRef = React.useRef(null);
  var rulesRef = React.useRef(null);
  var valuesRef = React.useRef(null);
  var hasChangedRef = React.useRef(false);

  var _React$useState = React.useState({
    rulesName: getName(),
    newRulesName: '',
    rulesValue: ''
  }),
      state = _React$useState[0],
      setState = _React$useState[1];

  var stateRef = React.useRef(state);
  stateRef.current = state;

  var setValue = React.useCallback(function (name, immediate) {
    if (name) {
      storage.set('previewRulesName', name);
    } else {
      name = getName();
    }
    var rulesModal = dataCenter.getRulesModal();
    var item = rulesModal.getItem(name);
    var value = item && item.value || '';
    var lf = value ? '\n\n' : '\n';
    var curRules = rulesRef.current;
    if (value.indexOf(curRules) !== -1 && !/[\r\n]/.test(curRules)) {
      if (value.indexOf('```') === -1) {
        value = value.split(/\r\n|\r|\n/).map(function(line) {
          return line.trim().split(/\s+/).join(' ') === curRules ? '' : line;
        }).join('\n');
      } else {
        value = value.replace(LINE__RE, function(line, _, key) {
          if (key) {
            return line;
          }
          return line.trim().split(/\s+/).join(' ') === curRules ? '' : line;
        });
      }
    }
    if (dataCenter.backRulesFirst) {
      value = value.replace(/\s+$/, '') + lf + curRules + '\n';
    } else {
      value = curRules + lf + value.replace(/^\s+/, '');
    }
    var handleEnd = function() {
      var editor = editorRef.current;
      dataCenter.backRulesFirst && editor._editor.scrollTo(0, 10000000);
      setState(function (prev) { return Object.assign({}, prev, { rulesValue: value }); });
    };
    if (immediate) {
      setTimeout(handleEnd, 100);
    } else {
      setTimeout(handleEnd, 360);
    }
    setState(function (prev) { return Object.assign({}, prev, { rulesName: getName(name) }); });
  }, []);

  var show = React.useCallback(function (rules, values) {
    rulesRef.current = rules;
    valuesRef.current = values;
    hasChangedRef.current = false;
    setValue();
    rulesDialogRef.current.show();
  }, []);

  var showCreateRules = React.useCallback(function () {
    createRulesRef.current.show();
    var input = rulesNameInputRef.current;
    setTimeout(function() {
      input.select();
      input.focus();
    }, 300);
  }, []);

  var onRulesChange = React.useCallback(function (e) {
    var name = e.target.value;
    if (name) {
      if (!hasChangedRef.current) {
        return setValue(name, true);
      }
      win.confirm('Unsaved changes will be lost. Continue?', function(sure) {
        if (sure) {
          hasChangedRef.current = false;
          setValue(name, true);
        }
      });
      return;
    }
    showCreateRules();
  }, []);

  var onRulesValueChange = React.useCallback(function (e) {
    hasChangedRef.current = true;
    setState(function (prev) { return Object.assign({}, prev, { rulesValue: e.getValue() }); });
  }, []);

  var onNewNameChange = React.useCallback(function (e) {
    var name = e.target.value.replace(/\s+/g, '');
    setState(function (prev) { return Object.assign({}, prev, { newRulesName: name }); });
  }, []);

  var createRules = React.useCallback(function () {
    var filename = stateRef.current.newRulesName;
    dataCenter.rules.add({
      name: filename,
      value: ''
    }, function (result, xhr) {
      if (result && result.ec === 0) {
        events.trigger('addNewRulesFile', {
          filename: filename,
          data: ''
        });
        createRulesRef.current.hide();
        setState(function (prev) { return Object.assign({}, prev, { newRulesName: '', rulesName: filename }); });
        setValue(filename, true);
      } else {
        util.showSystemError(xhr);
      }
    });
  }, []);

  var saveValue = React.useCallback(function (cb) {
    var values = valuesRef.current;
    var name = values && values.name;
    var value = values && values.value;
    if (!name || values.isFile || !util.isString(name) || !util.isString(value)) {
      return cb();
    }
    var next = function(sure) {
      if (sure) {
        dataCenter.values.add({
          name: name,
          value: value
        }, function (data, xhr) {
          if (data && data.ec === 0) {
            events.trigger('addNewValuesFile', {
              filename: name,
              data: value
            });
            cb();
          } else {
            util.showSystemError(xhr);
          }
        });
      }
    };
    var item = dataCenter.getValuesModal().getItem(name);
    if (item && item.value !== value) {
      return win.confirm('The name `' + name + '` is already in use. Overwrite?', next);
    }
    next(true);
  }, []);

  var createTempFile = React.useCallback(function (cb) {
    var s = stateRef.current;
    var values = valuesRef.current;
    var rulesValue = s.rulesValue;
    if (!values || !values.isFile) {
      return saveValue(cb);
    }
    var hasError;
    var createFile = function(base64, value, init) {
      dataCenter.createTempFile(JSON.stringify({
        clientId: dataCenter.getPageId(),
        value: value,
        base64: base64
      }), function (result, xhr) {
        if (result && result.ec === 0) {
          init && cb(TEMP_FILE_RE.test(rulesValue) ? result.filepath : null);
        } else if (!hasError) {
          hasError = true;
          util.showSystemError(xhr);
        }
      });
    };
    createFile(values.base64, values.value, true);
    var list = values.list;
    list = Array.isArray(list) ? list.slice(0, 10) : [];
    list.forEach(function(base64) {
      createFile(base64);
    });
  }, []);

  var save = React.useCallback(function () {
    var s = stateRef.current;
    var rulesValue = s.rulesValue;
    var filename = s.rulesName;
    createTempFile(function(filepath) {
      var values;
      if (filepath) {
        values = null;
        rulesValue = rulesValue.replace(TEMP_FILE_RE_G, filepath);
        var curRules = (rulesRef.current || '').replace(TEMP_FILE_RE_G, filepath);
        if (curRules) {
          var hasRule;
          rulesValue = rulesValue.replace(LINE__RE, function(line, _, key) {
            if (key) {
              return line;
            }
            if (line === curRules || line.trim().split(/\s+/).join(' ') === curRules) {
              hasRule = true;
              return '';
            }
            return line;
          });
          if (hasRule) {
            if (dataCenter.backRulesFirst) {
              rulesValue = rulesValue.replace(/\s+$/, '') + '\n\n' + curRules + '\n';
            } else {
              rulesValue = curRules + '\n\n' + rulesValue.replace(/^\s+/, '');
            }
          }
        }
      } else {
        values = valuesRef.current;
      }
      dataCenter.addRulesAndValues(JSON.stringify({
        clientId: dataCenter.getPageId(),
        rules: {
          name: filename,
          value: rulesValue
        },
        values: values
      }), function (result, xhr) {
        if (result && result.ec === 0) {
          events.trigger('addNewRulesFile', {
            filename: filename,
            data: rulesValue
          });
          events.trigger('addMockRulesSuccess');
          if (values) {
            events.trigger('addNewValuesFile', {
              filename: values.name,
              data: values.value
            });
          }
          rulesDialogRef.current.hide();
          events.trigger('hideMockDialog');
        } else {
          util.showSystemError(xhr);
        }
      });
    });
  }, []);

  React.useImperativeHandle(ref, function () {
    return { show: show };
  }, []);

  var rulesModal = dataCenter.getRulesModal();
  var newRulesName = state.newRulesName;
  var list = rulesModal.list;
  return (
    <Dialog ref={rulesDialogRef} wstyle="w-rules-dialog">
      <div className="modal-body">
        <CloseBtn />
        <div className="modal-title">
          Select Rules File:
          <select className="form-control" onChange={onRulesChange} value={state.rulesName}>
            {list.map(function(name) {
              return <option key={name} value={name}>{name}</option>;
            })}
            <option value="">+Create</option>
          </select>
          <button className="btn btn-secondary" onClick={showCreateRules}>+Create</button>
        </div>
        <Editor
          value={state.rulesValue}
          onChange={onRulesValueChange}
          ref={editorRef}
          mode="rules"
          theme={storage.get('rulesTheme') || 'cobalt'}
          fontSize={storage.get('rulesFontSize') || '14px'}
          lineNumbers={storage.get('showRulesLineNumbers') === 'true'}
          lineWrapping={!!storage.get('autoRulesLineWrapping')}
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
        <button
          type="button"
          className="btn btn-primary"
          onClick={save}
        >
          Save
        </button>
      </div>
      <Dialog ref={createRulesRef} wstyle="w-create-rules-dialog">
        <div className="modal-body">
          New Rules Filename:
          <input ref={rulesNameInputRef} style={{marginTop: 6}} className="form-control"
            maxLength="64" onChange={onNewNameChange} value={newRulesName} placeholder="Enter name" />
        </div>
        <div className="modal-footer">
          <button
            type="button"
            className="btn btn-secondary"
            data-bs-dismiss="modal"
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={createRules}
            disabled={!newRulesName || list.indexOf(newRulesName) !== -1}
          >
            Confirm
          </button>
        </div>
      </Dialog>
    </Dialog>
  );
});

var MockDialogWrap = React.memo(React.forwardRef(function MockDialogWrap(_, ref) {
  var rulesDialogRef = React.useRef(null);

  React.useImperativeHandle(ref, function () {
    return {
      show: function (text, values) {
        rulesDialogRef.current.show(text, values);
      }
    };
  }, []);

  return <RulesDialog ref={rulesDialogRef} />;
}));

module.exports = MockDialogWrap;
