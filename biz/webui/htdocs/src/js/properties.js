require('../css/properties.css');
var React = require('react');
var $ = require('jquery');
var util = require('./util');
var CopyBtn = require('./copy-btn');
var ExpandCollapse = require('./expand-collapse');
var ContextMenu = require('./context-menu');
var JSONTree = require('./components/react-json-tree');
var EnableHttpsBtn = require('./enable-https-btn');
var dataCenter = require('./data-center');
var HelpIcon = require('./help-icon');

var TUNNEL_RE = /^tunnel:\/\//;

function getSrcInfo(val, sep) {
  var index = sep ? val.indexOf(sep) : -1;
  var btnText = '';
  if (index !== -1) {
    btnText = val.substring(index);
    val = val.substring(0, index);
  }
  return { value: val, btnText: btnText };
}

function Properties(props) {
  var _React$useState = React.useState(false),
      viewSource = _React$useState[0],
      setViewSource = _React$useState[1];

  var propertiesRef = React.useRef(null);
  var contextMenuRef = React.useRef(null);
  var textStrRef = React.useRef(undefined);
  var jsonStrRef = React.useRef(undefined);
  var propsRef = React.useRef(props);
  propsRef.current = props;

  function onLocate(text) {
    var onClickLocate = propsRef.current.onClickLocate;
    onClickLocate && onClickLocate(text);
  }

  React.useEffect(function () {
    if (props.name === 'Rules') {
      var $el = $(propertiesRef.current);
      $el.on('mouseenter', 'td pre', function (e) {
        if (!e.ctrlKey && !e.metaKey) {
          return;
        }
        var target = e.target;
        var text = target.innerText;
        var index = text && text.indexOf(util.SOURCE_SEP);
        if (index > 0 && text.substring(index).indexOf(':') !== -1) {
          target.setAttribute('data-rule-source', '1');
        }
      }).on('mouseleave', 'td pre', function (e) {
        e.target.removeAttribute('data-rule-source');
      }).on('click', 'td pre', function (e) {
        if (!e.ctrlKey && !e.metaKey) {
          return;
        }
        onLocate(e.target.innerText);
      });
      return function () {
        $el.off('mouseenter', 'td pre');
        $el.off('mouseleave', 'td pre');
        $el.off('click', 'td pre');
      };
    }
  }, []);

  function toggle() {
    setViewSource(function (v) { return !v; });
  }

  function renderValue(val) {
    return val && val.length >= 2100 ? <ExpandCollapse text={val} /> : val;
  }

  function renderKey(name, value) {
    if (props.hideKeys) {
      return null;
    }
    var onHelp = props.onHelp;
    var showEnableBtn = props.showEnableBtn && name === 'URL' && TUNNEL_RE.test(value);
    var index = props.richKey ? name.indexOf('\r\u0000(') : -1;
    return (<th>
      {onHelp ? <HelpIcon data-name={name} onClick={onHelp} /> : undefined}
      {showEnableBtn ? <EnableHttpsBtn /> : null}
      {renderValue(index === -1 ? name : name.substring(0, index))}
      {index === -1 ? null : <span className="w-gray">{name.substring(index + 2)}</span>}
    </th>);
  }

  function onContextMenu(e) {
    util.handlePropsContextMenu(e, contextMenuRef.current);
  }

  function handleClick(e) {
    onLocate(e.target.dataset.text);
  }

  var isRules = props.name === 'Rules';
  var showEnableBtn = props.showEnableBtn;
  var sourceText = props.enableViewSource;
  var copyValue = props.enableCopyValue;
  var hasPluginRule = props.hasPluginRule;
  var rawName = props.rawName;
  var showJsonView = props.showJsonView;
  var cssMap = props.cssMap;
  var rawValue = props.rawValue;
  var modal = props.modal || {};
  var title = props.title || {};
  var clazz = props.wrapClass || '';
  var itemSep = isRules ? util.SOURCE_SEP : null;
  var isArr = Array.isArray(modal);
  var keys = Object.keys(modal);
  if (sourceText || copyValue) {
    var result = [];
    keys.forEach(function (name) {
      if (hasPluginRule && name === 'rule') {
        return;
      }
      var value = modal[name];
      name = sourceText ? name + ': ' : '';
      result.push(
        Array.isArray(value)
          ? value
            .map(function (val) {
              return name + util.toString(val);
            })
            .join('\n')
          : name + util.toString(value)
      );
    });
    sourceText = sourceText && result.join('\n');
    if (copyValue) {
      copyValue = result.filter(util.noop).join('\n').trim();
      if (isRules) {
        copyValue = util.removeRulesComments(copyValue);
      }
    }
  }
  if (textStrRef.current !== sourceText) {
    textStrRef.current = sourceText;
    try {
      jsonStrRef.current = JSON.stringify(modal, null, '  ');
    } catch (e) {
      jsonStrRef.current = undefined;
    }
  }

  return (
    <div
      ref={propertiesRef}
      className={
        'w-props-wrap ' +
        (viewSource
          ? 'w-props-view-source '
          : 'w-props-view-parsed ') +
        (props.hide ? 'hide' : '') +
        (clazz ? ' ' + clazz : '')
      }
    >
      {sourceText ? (
        <div className="w-textarea-bar">
          <CopyBtn value={sourceText} name="AsText" />
          {jsonStrRef.current ? (
            <CopyBtn value={jsonStrRef.current} name="AsJSON" />
          ) : undefined}
          <a onClick={toggle}>{viewSource ? 'Form' : 'Text'}</a>
        </div>
      ) : undefined}
      {copyValue ? (
        <div className="w-textarea-bar">
          <CopyBtn value={copyValue} name={props.name} />
        </div>
      ) : undefined}
      {sourceText ? (
        <pre className="w-props-source">
          {renderValue(sourceText)}
        </pre>
      ) : undefined}
      <table
        className={
          'table w-props w-props-parsed ' + (props.className || '')
        }
        onContextMenu={onContextMenu}
      >
        <tbody>
          {rawValue ? (
            <tr key="raw" className={rawValue ? undefined : 'w-no-value'}
              data-name={rawName}  data-value={rawValue}>
              <th>{rawName}</th>
              <td className="w-props-raw-data w-user-select-none" title={rawValue}>
                <pre>
                  {renderValue(rawValue)}
                </pre>
              </td>
            </tr>
          ) : null}
          {keys.map(function (name, i) {
            var value = modal[name];
            if (Array.isArray(value)) {
              return value.map(function (val, i) {
                val = util.toString(val);
                var json = showJsonView && util.likeJson(val) && util.parseJSON(val);
                return (
                  <tr key={i} className={val ? undefined : 'w-no-value'}
                    data-name={name}  data-value={val}>
                    {renderKey(name, val)}
                    <td
                      className={json ? 'w-props-json' : 'w-user-select-none'}
                      onContextMenu={json ? util.stopPropagation : null}
                    >
                      {
                        json ? <JSONTree data={json}
                          onSearch={function() {
                            util.showJSONDialog(json);
                          }}
                        /> : <pre>
                          {renderValue(val)}
                        </pre>
                      }
                    </td>
                  </tr>
                );
              });
            }
            value = util.toString(value);
            var json = showJsonView && util.likeJson(value) && util.parseJSON(value);
            var css = cssMap && cssMap[name];
            var style = css && css.style;
            var className = css && css.className;
            var showInfo = !json && showEnableBtn && name === 'Status Code' && value === 'captureError';
            var list = isRules ? value.split(util.CRLF_RE) : null;

            return (
              <tr
                key={name}
                title={title[name]}
                className={value ? undefined : 'w-no-value'}
                data-name={name}  data-value={value}
              >
                {renderKey(isArr ? i + 1 + '' : name, value)}
                <td
                  className={(json ? 'w-props-json ' : 'w-user-select-none ') + (className || '')}
                  style={style}
                  onContextMenu={json ? util.stopPropagation : null}
                >
                  {
                    json ? <JSONTree data={json} onSearch={function() {
                      util.showJSONDialog(json);
                    }} /> : (list ? list.map(function(val) {
                      var info = getSrcInfo(val, itemSep);
                      var btnText = info.btnText;
                      var noLocate = btnText.indexOf(':') === -1 && (!dataCenter.whistleId || (btnText !== '# (From Mock Rules)' && btnText !== '# (From Service Rules)'));
                      return (
                        <pre>
                          {renderValue(info.value)}
                          {noLocate ? <span className="w-src-info">{btnText}</span> : <a className="w-src-info" onClick={handleClick} data-text={val}>{btnText}</a> }
                        </pre>
                      );
                    }) : <pre className={showInfo ? 'w-align-items' : null}>{
                      showInfo ? <HelpIcon className="w-props-icon" docsUrl="faq.html#capture-error" /> : null}{renderValue(value)
                    }</pre>)
                  }
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <ContextMenu ref={contextMenuRef} />
    </div>
  );
}

module.exports = Properties;
