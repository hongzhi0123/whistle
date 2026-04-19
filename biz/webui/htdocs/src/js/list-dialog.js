require('../css/list-dialog.css');
var React = require('react');
var util = require('./util');
var Dialog = require('./dialog');
var Tabs = require('./tabs');
var RuleList = require('./rule-list');
var $ = require('jquery');
var parseRules = require('./parse-rules');
var dataCenter = require('./data-center');
var ShareViaURLBtn = require('./share-via-url-btn');
var Icon = require('./icon');
var CloseBtn = require('./close-btn');

var TEMP_LINK_RE_G = /(?:^|\s)(?:[\w-]+:\/\/)?temp\/([\da-z]{64})(?:\.[\w-]+)?(?:$|\s)/mg;

var ListDialog = React.memo(function ListDialog({ list, name, tips, onConfirm, modal, title, isRules }) {
  var _ = React.useState({
    checkedItems: {},
    checkedRuleList: [],
    ruleListLen: 0,
    filename: '',
    rulesModal: null,
    tabs: [
      {
        icon: 'file',
        name: 'Rules Files',
        active: true
      },
      {
        icon: 'list',
        name: 'Rules Items'
      }
    ]
  });
  var state = _[0];
  var setState = _[1];

  var dialogRef = React.useRef(null);
  var filenameRef = React.useRef(null);
  var exportDataRef = React.useRef(null);
  var exportNameRef = React.useRef(null);
  var dataRef = React.useRef(null);

  var isVisible = function() {
    return dialogRef.current && dialogRef.current.isVisible();
  };

  var onChange = function(e) {
    var target = e.target;
    var targetName = target.parentNode.title;
    setState(function(prev) {
      var checkedItems = prev.checkedItems;
      if (target.checked) {
        checkedItems[targetName] = 1;
      } else {
        delete checkedItems[targetName];
      }
      return { checkedItems: checkedItems, checkedRuleList: prev.checkedRuleList, ruleListLen: prev.ruleListLen, filename: prev.filename, rulesModal: prev.rulesModal, tabs: prev.tabs };
    });
  };

  var download = function(data) {
    var input = filenameRef.current;
    var form = exportDataRef.current;
    exportNameRef.current.value = input.value.trim();
    dataRef.current.value = JSON.stringify(data);
    form.submit();
    input.value = '';
  };

  var filterFilename = function(e) {
    setState(function(prev) {
      return { checkedItems: prev.checkedItems, checkedRuleList: prev.checkedRuleList, ruleListLen: prev.ruleListLen, filename: util.formatFilename(e.target.value), rulesModal: prev.rulesModal, tabs: prev.tabs };
    });
  };

  var getInputValue = function() {
    return util.formatFilename(filenameRef.current.value.trim());
  };

  var getRuleList = function(cb) {
    var rulesModal = state.rulesModal;
    var allValues = {};
    var checkedList = state.checkedRuleList;
    var allList = [];
    rulesModal.list.forEach(function(item, i) {
      if (i && item.checked) {
        allValues = $.extend({}, item.rawValues, allValues);
      }
      item.rules.forEach(function(rule) {
        allList.push(rule.join(' '));
      });
    });
    var defaultItem = rulesModal.list[0];
    if (defaultItem && defaultItem.checked) {
      allValues = $.extend({}, defaultItem.rawValues, allValues);
    }

    var rules = checkedList.filter(function(line) {
      return allList.indexOf(line) !== -1;
    }).join('\n');
    var values = [];
    var files = [];
    rules.replace(/\{([^\s}]+)\}/g, function (_, key) {
      var val = allValues[key];
      if (values.indexOf(val) === -1) {
        values.push(val);
      }
    }).replace(TEMP_LINK_RE_G, function (_, filename) {
      if (files.indexOf(filename) === -1 && files.length < 11) {
        files.push(filename);
      }
    });
    values = values.join('\n');
    if (values) {
      rules += '\n\n' + values;
    }
    var newVals;
    var filename = getInputValue() || 'mock_' + util.formatDate() + '.txt';
    var execCb = function() {
      cb([rules, newVals || {}], filename);
    };
    if (files.length) {
      dataCenter.getTempFile({ files: files.join() }, function (result) {
        var list = result && result.list;
        if (list && list.length) {
          newVals = {
            isFile: true,
            base64: list.shift(),
            list: list
          };
        }
        execCb();
      });
    } else {
      execCb();
    }
  };

  var exportRuleList = function() {
    getRuleList(function (data, filename) {
      util.download(data, filename);
    });
  };

  var isRuleList = function() {
    return state.tabs[1].active;
  };

  var onConfirmHandler = function(e) {
    if (e.target.disabled) {
      return;
    }
    dialogRef.current.hide();
    if (isRuleList()) {
      return exportRuleList();
    }
    var items = state.checkedItems;
    download(items);
  };

  var getExportData = function(cb) {
    if (isRuleList()) {
      return getRuleList(cb);
    }
    cb(state.checkedItems);
  };

  var getAllItems = function() {
    var result = {};
    list.forEach(function (name) {
      result[name] = 1;
    });
    return result;
  };

  var getRulesModal = function() {
    return name === 'rules' && modal;
  };

  var show = function(selectedList) {
    var rulesModal = getRulesModal();
    dialogRef.current.show();
    if (selectedList) {
      if (selectedList && typeof selectedList === 'string') {
        selectedList = [selectedList];
      }
      var checkedItems = {};
      if (Array.isArray(selectedList)) {
        selectedList.forEach(function(selectedName) {
          if (list.indexOf(selectedName) !== -1) {
            checkedItems[selectedName] = 1;
          }
        });
      }
      setState(function(prev) {
        return { checkedItems: checkedItems, checkedRuleList: prev.checkedRuleList, ruleListLen: prev.ruleListLen, filename: prev.filename, rulesModal: prev.rulesModal, tabs: prev.tabs };
      });
    }
    if (!onConfirm) {
      setTimeout(function () {
        filenameRef.current.focus();
        filenameRef.current.select();
      }, 500);
    }

    if (rulesModal) {
      var ruleListLen = 0;
      var map = {};
      var modalData = state.rulesModal;
      var parsedList = rulesModal.list.map(function(name) {
        var item = rulesModal.get(name);
        var data = parseRules(item.value) || { rules: [], values: {}, rawValues: {} };
        var oldData = modalData && modalData.map[name];
        data.name = name;
        data.checked = oldData && oldData.checked;
        map[name] = data;
        ruleListLen += data.rules.length;
        return data;
      });
      setState(function(prev) {
        return { checkedItems: prev.checkedItems, checkedRuleList: prev.checkedRuleList, ruleListLen: ruleListLen, filename: prev.filename, rulesModal: { list: parsedList, map: map }, tabs: prev.tabs };
      });
    }
  };

  var hide = function() {
    dialogRef.current.hide();
  };

  var preventDefault = function(e) {
    e.preventDefault();
  };

  var onTabChange = function(tab) {
    setState(function(prev) {
      var tabs = prev.tabs.map(function(t) {
        t.active = false;
        return t;
      });
      tab.active = true;
      return { checkedItems: prev.checkedItems, checkedRuleList: prev.checkedRuleList, ruleListLen: prev.ruleListLen, filename: prev.filename, rulesModal: prev.rulesModal, tabs: tabs };
    });
  };

  var onCheckedRuleChange = function(checkedList) {
    setState(function(prev) {
      return { checkedItems: prev.checkedItems, checkedRuleList: checkedList, ruleListLen: prev.ruleListLen, filename: prev.filename, rulesModal: prev.rulesModal, tabs: prev.tabs };
    });
  };

  var checkAll = function(e) {
    if (!list || !list.length) {
      return;
    }
    var checkedItems = {};
    if (e.target.checked) {
      list.forEach(function (listName) {
        checkedItems[listName] = 1;
      });
    }
    setState(function(prev) {
      return { checkedItems: checkedItems, checkedRuleList: prev.checkedRuleList, ruleListLen: prev.ruleListLen, filename: prev.filename, rulesModal: prev.rulesModal, tabs: prev.tabs };
    });
  };

  var checkItem = function(e, item) {
    item.checked = e.target.checked;
    setState(function(prev) {
      return prev;
    });
  };

  var onShare = function(err) {
    if (!err) {
      dialogRef.current.hide();
      filenameRef.current.value = '';
    }
  };

  var tabs = state.tabs;
  var ruleListLen = state.ruleListLen;
  var rulesModal = state.rulesModal;
  var listData = list || [];
  var listLen = listData.length;
  var checkedItems = state.checkedItems;
  var checkedNames = Object.keys(checkedItems);
  var selectedCount = rulesModal && tabs[1].active ? state.checkedRuleList.length : checkedNames.length;
  var pageName = name;
  var tipsText = selectedCount ? tips : null;
  var checkedAll = listLen && listData.every(function (n) {
    return checkedNames.indexOf(n) !== -1;
  });

  return (
    <Dialog ref={dialogRef} wclassName="w-list-dialog">
      { title ? <div className="modal-header">
        <h4>{title}</h4>
        <CloseBtn />
      </div> : null }
      <div className="modal-body">
        {title ? null : <CloseBtn />}
        {rulesModal ? <Tabs tabs={tabs} onChange={onTabChange} /> : null}
        <div className={tabs[0].active ? '' : ' hide'} style={{marginTop: 10}}>
          <div className="w-list-wrapper">
            {listData.map(function (listName, i) {
              if (!i && isRules) {
                return;
              }
              return (
                <label title={listName} key={listName}>
                  <input
                    onChange={onChange}
                    type="checkbox"
                    checked={!!checkedItems[listName]}
                  />
                  {util.isGroup(listName) ? <Icon name="triangle-right" className="w-list-group-icon" /> : null}
                  {listName}
                </label>
              );
            })}
          </div>
          {tipsText ? <h5 className="w-list-tips-title">{tipsText}</h5> : null}
        </div>
        {rulesModal ? <RuleList modal={rulesModal} hide={!tabs[1].active} onChange={onCheckedRuleChange} /> : null}
        {tipsText ? <div className="w-list-tips">
          {
            checkedNames.map(function(checkedName) {
              return (
                <span key={checkedName}>
                  {util.isGroup(checkedName) ? <Icon name="triangle-right" className="w-list-group-icon" /> : null}
                  {checkedName}
                </span>
              );
            })
          }
        </div> : (onConfirm && !rulesModal ? null : <p style={{marginTop: 10, whiteSpace: 'nowrap'}}>
              Filename:
          <input
            ref={filenameRef}
            value={state.filename}
            onChange={filterFilename}
            style={{ width: 812, display: 'inline-block', marginLeft: 5 }}
            className="form-control"
            placeholder="Enter filename (optional)"
          />
        </p>)}
      </div>
      <div className="modal-footer">
        {onConfirm ? null : <label className={'w-kv-check-all' + (tabs[1].active ? ' hide' : '')}>
          <input type="checkbox" checked={checkedAll} onChange={checkAll} disabled={!listLen} />
        Select all
        </label>}
        <button
          type="button"
          className="btn btn-secondary"
          data-bs-dismiss="modal"
        >
          Cancel
        </button>
        {onConfirm ? null : <ShareViaURLBtn getFilename={getInputValue} disabled={!selectedCount}
          type={isRuleList() ? 'mock' : name}
          getData={getExportData} onComplete={onShare} />}
        <button
          type="button"
          className="btn btn-primary"
          disabled={!selectedCount}
          onMouseDown={preventDefault}
          onClick={onConfirm ? function() {
            onConfirm(checkedNames);
          } : onConfirmHandler}
        >
          {onConfirm ? 'Confirm' : 'Export' + ' (' + selectedCount + ' / ' + (tabs[1].active ?  ruleListLen : listLen) + ')'}
        </button>
      </div>
      <form
        action={'cgi-bin/' + pageName + '/export'}
        ref={exportDataRef}
        style={{ display: 'none' }}
        target="downloadTargetFrame"
      >
        <input ref={exportNameRef} type="hidden" name="filename" />
        <input ref={dataRef} type="hidden" name={pageName} />
      </form>
    </Dialog>
  );
});

module.exports = ListDialog;
