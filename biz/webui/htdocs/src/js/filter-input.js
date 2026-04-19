require('../css/filter-input.css');
var util = require('./util');
var React = require('react');
var $ = require('jquery');
var storage = require('./storage');
var win = require('./win');
var Icon = require('./icon');
var CloseBtn = require('./close-btn');

var MAX_LEN = 128;
var TYPES = ['JSON', 'HTML', 'CSS', 'JS', 'Font', 'Img', 'Media', 'WS', 'Tunnel', 'Wasm', 'Mock', 'Rules', 'Import', 'Composer', 'Error', 'Other'];
var TITLES = {
  JS: 'JavaScript',
  Img: 'Image',
  WS: 'WebSocket',
  Wasm: 'WebAssembly',
  Mock: 'Show mock requests',
  Error: 'Show error requests',
  Import: 'Show import sessions',
  Composer: 'Show composer requests',
  Rules: 'Show requests matched rules'
};

function initHintList(hintKey) {
  if (!hintKey) {
    return [];
  }
  try {
    var hintList = JSON.parse(storage.get(hintKey));
    if (Array.isArray(hintList)) {
      var map = {};
      return hintList
        .map(function (key) {
          return typeof key === 'string' ? key.substring(0, MAX_LEN) : null;
        })
        .filter(function (key) {
          if (!key || map[key]) {
            return false;
          }
          map[key] = 1;
          return true;
        })
        .slice(0, MAX_LEN);
    }
  } catch (e) {}
  return [];
}

var FilterInput = React.forwardRef(function FilterInput(props, ref) {
  var inputRef = React.useRef(null);
  var hintsRef = React.useRef(null);
  var hintElemRef = React.useRef(null);
  var allHintListRef = React.useRef(initHintList(props.hintKey));
  var timerRef = React.useRef(null);
  var propsRef = React.useRef(props);
  propsRef.current = props;

  var stateArr = React.useState({ hintList: [], filterType: '', filterText: '' });
  var state = stateArr[0];
  var setState = stateArr[1];
  var stateRef = React.useRef(state);
  stateRef.current = state;

  React.useImperativeHandle(ref, function () {
    return {
      focus: function () {
        var input = inputRef.current;
        if (input) {
          input.select();
          input.focus();
        }
      }
    };
  });

  var filterHints = React.useCallback(function (keyword) {
    keyword = keyword ? keyword.trim() : '';
    var count = 10;
    var addonHints = propsRef.current.addonHints || [];
    if (!keyword) {
      return addonHints.concat(allHintListRef.current.slice(-count));
    }
    addonHints = addonHints.slice(1);
    count += addonHints.length;
    var allHintList = addonHints.concat(allHintListRef.current);
    var list = [];
    var lk = keyword.toLowerCase();
    var notColon = keyword.indexOf(':') === -1;
    for (var i = allHintList.length - 1; i >= 0; i--) {
      var key = allHintList[i];
      if (key !== keyword && key.toLowerCase().indexOf(lk) !== -1 &&
      (addonHints.indexOf(key) === -1 || notColon)) {
        list.unshift(key);
        if (list.length >= count) {
          return list;
        }
      }
    }
    return list;
  }, []);

  var addHint = React.useCallback(function () {
    var value = stateRef.current.filterText;
    value = value && value.trim();
    if (value) {
      var list = allHintListRef.current;
      var index = list.indexOf(value);
      if (index !== -1) {
        list.splice(index, 1);
      }
      if (list.length > MAX_LEN) {
        list.splice(0, 1);
      }
      list.push(value);
      try {
        storage.set(propsRef.current.hintKey, JSON.stringify(list));
      } catch (e) {}
    }
  }, []);

  var hideHints = React.useCallback(function () {
    setState(function (prev) {
      return { hintList: null, filterType: prev.filterType, filterText: prev.filterText };
    });
    addHint();
  }, []);

  var changeInput = React.useCallback(function (value) {
    var curProps = propsRef.current;
    curProps.onChange && curProps.onChange(value);
    var hintKey = curProps.hintKey;
    hintKey && clearTimeout(timerRef.current);
    setState(function (prev) {
      return { hintList: filterHints(value), filterType: prev.filterType, filterText: value };
    });
    if (hintKey) {
      timerRef.current = setTimeout(addHint, 10000);
    }
  }, []);

  var onFilterChange = React.useCallback(function (e) {
    changeInput(e ? e.target.value : '');
  }, []);

  var onClick = React.useCallback(function (e) {
    changeInput(e.target.title);
    hideHints();
  }, []);

  var showHints = React.useCallback(function (e) {
    if (!propsRef.current.hintKey) {
      return;
    }
    var curText = stateRef.current.filterText;
    setState(function (prev) {
      return { hintList: filterHints(curText), filterType: prev.filterType, filterText: prev.filterText };
    });
    if (e) {
      setTimeout(function () {
        var $hints = hintElemRef.current;
        if ($hints) {
          $hints.scrollTop(1000000000);
        }
      }, 0);
    }
    var input = inputRef.current;
    var hints = hintsRef.current;
    if (input && hints) {
      var top = input.getBoundingClientRect().y - 130;
      hints.style.setProperty('--h-hints', Math.max(Math.min(top, 360), 200) + 'px');
    }
  }, []);

  var clearFilterText = React.useCallback(function () {
    propsRef.current.onChange && propsRef.current.onChange('');
    var hintList = null;
    if (document.activeElement === inputRef.current) {
      hintList = filterHints();
    }
    var hasChanged = stateRef.current.filterText;
    setState(function (prev) {
      return { hintList: hintList, filterType: prev.filterType, filterText: '' };
    });
    if (hasChanged) {
      setTimeout(function () { onFilterChange(); }, 0);
    }
  }, []);

  var onFilterKeyDown = React.useCallback(function (e) {
    var $hints = hintElemRef.current;
    var elem;
    if (e.keyCode === 27) {
      var hintList = stateRef.current.hintList;
      if (hintList === null) {
        showHints();
      } else {
        hideHints();
      }
    } else if (e.keyCode === 38) {
      elem = $hints && $hints.find('.w-active');
      if (stateRef.current.hintList === null) {
        showHints();
      }
      if (elem && elem.length) {
        elem.removeClass('w-active');
        elem = elem.prev('li').addClass('w-active');
      }
      if (!elem || !elem.length) {
        elem = $hints && $hints.find('li:last');
        if (elem) { elem.addClass('w-active'); }
      }
      if (elem) { util.ensureVisible(elem, $hints); }
      e.preventDefault();
    } else if (e.keyCode === 40) {
      elem = $hints && $hints.find('.w-active');
      if (stateRef.current.hintList === null) {
        showHints();
      }
      if (elem && elem.length) {
        elem.removeClass('w-active');
        elem = elem.next('li').addClass('w-active');
      }
      if (!elem || !elem.length) {
        elem = $hints && $hints.find('li:first');
        if (elem) { elem.addClass('w-active'); }
      }
      if (elem) { util.ensureVisible(elem, $hints); }
      e.preventDefault();
    } else if (e.keyCode === 13) {
      elem = $hints && $hints.find('.w-active');
      var value = elem && elem.attr('title');
      if (value) {
        changeInput(value);
        hideHints();
      }
    } else if (e.ctrlKey || e.metaKey) {
      if (e.keyCode == 68) {
        clearFilterText();
        e.preventDefault();
        e.stopPropagation();
      } else if (e.keyCode == 88) {
        e.stopPropagation();
      }
    }
    if (typeof propsRef.current.onKeyDown === 'function') {
      propsRef.current.onKeyDown(e);
    }
  }, []);

  var clear = React.useCallback(function () {
    win.confirm('Confirm to clear history?', function (sure) {
      if (sure) {
        storage.set(propsRef.current.hintKey, '');
        allHintListRef.current = [];
        hideHints();
      }
    });
  }, []);

  var handleFilterType = React.useCallback(function (e) {
    var target = e.target;
    if (target.nodeName !== 'SPAN') {
      return;
    }
    var type = target.textContent;
    var filterType = type === 'All' ? '' : type;
    if (filterType === stateRef.current.filterType) {
      return;
    }
    setState(function (prev) {
      return { hintList: prev.hintList, filterType: filterType, filterText: prev.filterText };
    });
    propsRef.current.onFilterTypeChange(filterType);
  }, []);

  // set up hintElem jQuery ref and global mousedown handler
  React.useEffect(function () {
    hintElemRef.current = $(hintsRef.current);
    var handler = function (e) {
      if (stateRef.current.hintList !== null && !$(e.target).closest('.w-filter-con').length) {
        hideHints();
      }
    };
    $(document.body).on('mousedown', handler);
    var onFilterTypeChange = propsRef.current.onFilterTypeChange;
    if (typeof onFilterTypeChange === 'function') {
      onFilterTypeChange(stateRef.current.filterType);
    }
    return function () {
      $(document.body).off('mousedown', handler);
    };
  }, []);

  var filterText = state.filterText || '';
  var hintKey = props.hintKey;
  var hintList = state.hintList;
  var addonHints = props.addonHints || [];
  var showTypes = typeof props.onFilterTypeChange === 'function';
  var filterType = state.filterType;
  if (TYPES.indexOf(filterType) === -1) {
    filterType = '';
  }

  return (
    <div className={'w-filter-con' + (showTypes ? ' w-filter-show-types' : '')} style={props.wStyle}>
      {hintKey ? (
        <div
          className="w-filter-hint"
          style={{ display: hintList && hintList.length ? '' : 'none' }}
          onMouseDown={util.preventBlur}
        >
          <div className="w-filter-bar">
            <a onClick={clear}>
              <Icon name="trash" />
              Clear history
            </a>
            <CloseBtn onClick={hideHints} />
          </div>
          <ul ref={hintsRef}>
            {hintList &&
              hintList.map(function (key) {
                var title = key;
                if (addonHints.indexOf(key) !== -1) {
                  title = key.substring(0, key.indexOf(':') + 1);
                }
                return (
                  <li key={key} onClick={onClick} title={title}>
                    {key}
                  </li>
                );
              })}
          </ul>
        </div>
      ) : undefined}
      {showTypes ? (
        <div className="w-filter-type-bar" onClick={handleFilterType} onMouseDown={util.preventBlur}>
          <span className={filterType ? undefined : 'w-active'}>All</span>
          {TYPES.map(function (type) {
            return <span key={type} title={TITLES[type] || type} className={filterType === type ? 'w-active' : undefined}>{type}</span>;
          })}
        </div>
      ) : undefined}
      <input
        type="text"
        ref={inputRef}
        value={filterText}
        onChange={onFilterChange}
        onKeyDown={onFilterKeyDown}
        onFocus={showHints}
        onDoubleClick={showHints}
        onBlur={hideHints}
        className="w-filter-input"
        maxLength={MAX_LEN}
        placeholder={'Type filter text' + (props.placeholder || '')}
      />
      <button
        onMouseDown={util.preventBlur}
        onClick={clearFilterText}
        style={{ display: state.filterText ? 'block' : 'none' }}
        type="button"
        className="close w-clear-input"
        title="Ctrl[Command]+D"
      >&times;</button>
    </div>
  );
});

module.exports = FilterInput;
