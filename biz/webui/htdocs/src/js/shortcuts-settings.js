var React = require('react');
var Dialog = require('./dialog');
var util = require('./util');
var dataCenter = require('./data-center');
var CloseBtn = require('./close-btn');


var CMD = 'Ctrl[Command]';
var SETTINGS = [
  {
    'category': 'Network',
    'list': [
      [
        'importNetwork',
        CMD + ' + I',
        'Import network sessions'
      ],
      [
        'exportNetwork',
        CMD + ' + E',
        'Export network sessions'
      ],
      [
        'saveNetwork',
        CMD + ' + S',
        'Save network sessions'
      ],
      [
        'toggleNetworkState',
        CMD + ' + O',
        'Turn captured requests ON or OFF'
      ],
      [
        'toggleNetworkPanelLayout',
        CMD + ' + L',
        'Toggle Network Panel layout: Left-right or top-bottom'
      ],
      [
        'openNetworkSettings',
        CMD + ' + .',
        'Open network settings'
      ],
      [
        'removeNetworkSessions',
        CMD + ' + D',
        'Remove selected network sessions'
      ],
      [
        'switchNetworkView',
        CMD + ' + B',
        'Switch between tree and list view of network sessions'
      ],
      [
        'replaySelectedRequests',
        CMD + ' + Enter',
        'Replay selected requests'
      ],
      [
        'replaySelectedRequestsTimes',
        CMD + ' + Shift + Enter',
        'Set the number of times to replay the selected requests'
      ],
      [
        'abortRequest',
        CMD + ' + A',
        'Abort requests'
      ],
      [
        'clearNetworkSessions',
        CMD + ' + X',
        'Clear network sessions'
      ],
      [
        'focusNetworkSearchBox',
        '/',
        'Focus the network search box at the bottom'
      ]
    ]
  },
  {
    'category': 'Frames',
    'list': [
      [
        'replaySelectedFrame',
        CMD + ' + Enter',
        'Replay selected frames'
      ],
      [
        'clearNetworkFrames',
        CMD + ' + X',
        'Clear frames'
      ]
    ]
  },
  {
    'category': 'Rules',
    'list': [
      [
        'importRules',
        CMD + ' + I',
        'Import rules'
      ],
      [
        'exportRules',
        CMD + ' + E',
        'Export rules'
      ],
      [
        'saveRulesChanges',
        CMD + ' + S',
        'Save rules changes'
      ],
      [
        'toggleRules',
        CMD + ' + O',
        'Turn rules ON or OFF'
      ],
      [
        'toggleRulesNum',
        CMD + ' + L',
        'Toggle line numbers'
      ],
      [
        'openRulesSettings',
        CMD + ' + .',
        'Open rules settings'
      ],
      [
        'focusRulesSearchBox',
        '/',
        'Focus the rules search box at the bottom'
      ]
    ]
  },
  {
    'category': 'Values',
    'list': [
      [
        'importValues',
        CMD + ' + I',
        'Import values'
      ],
      [
        'exportValues',
        CMD + ' + E',
        'Export values'
      ],
      [
        'saveValuesChanges',
        CMD + ' + S',
        'Save values changes'
      ],
      [
        'toggleValuesNum',
        CMD + ' + L',
        'Toggle line numbers'
      ],
      [
        'openValuesSettings',
        CMD + ' + .',
        'Open values settings'
      ],
      [
        'focusValuesSearchBox',
        '/',
        'Focus the values search box at the bottom'
      ]
    ]
  },
  {
    'category': 'Plugins',
    'list': [
      [
        'openInstallPlugins',
        CMD + ' + I',
        'Open the plugin installation dialog box'
      ],
      [
        'togglePlugins',
        CMD + ' + O',
        'Turn all plugins ON or OFF'
      ]
    ]
  },
  {
    'category': 'Others',
    'list': [
      [
        'switchTabReverse',
        CMD + ' + <--',
        'Toggle Network, Rules, Values, and Plugins in reverse order'
      ],
      [
        'switchTab',
        CMD + ' + -->',
        'Toggle Network, Rules, Values, and Plugins'
      ],
      [
        'openService',
        CMD + ' + J',
        'Open service dialog'
      ]
    ]
  }
];

var ShortcutsSettings = React.forwardRef(function ShortcutsSettings(props, ref) {
  var dialogRef = React.useRef(null);
  var _React$useState = React.useState({ settings: util.shortcutsSettings }),
      state = _React$useState[0],
      setState = _React$useState[1];

  React.useImperativeHandle(ref, function () {
    return {
      show: function () {
        dialogRef.current.show();
      },
      hide: function () {
        dialogRef.current.hide();
      }
    };
  }, []);

  var onChange = React.useCallback(function (e) {
    var target = e.target;
    if (target.nodeName !== 'INPUT') {
      return;
    }
    var checked = target.checked;
    var name = target.getAttribute('data-name');
    var settings = state.settings;
    settings[name] = checked;
    setState({ settings: settings });
    util.saveShortcutsSettings();
  }, [state.settings]);

  var settings = state.settings;

  return (
    <Dialog ref={dialogRef} wstyle="w-shortcuts">
      <div>
        <div className="modal-header">
          <h4>
            Shortcuts Settings
          </h4>
          <CloseBtn />
        </div>
        <div className="modal-body" onChange={onChange}>
          {SETTINGS.map(function(setting) {
            return (
              <div>
                <h5 key={setting.category}>{setting.category}</h5>
                {setting.list.map(function(item) {
                  if (!dataCenter.whistleId && item[0] === 'openService') {
                    return null;
                  }
                  return <label key={item[0]}>
                    <input type="checkbox" data-name={item[0]} checked={settings[item[0]] !== false} /> <strong>{item[1]} :</strong> {item[2]}
                  </label>;
                })}
              </div>
            );
          })}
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
      </div>
    </Dialog>
  );
});

module.exports = ShortcutsSettings;
