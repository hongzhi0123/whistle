var React = require('react');
var CertsInfoDialog = require('./certs-info-dialog');
var QRCodeImg = require('./qrcode');
var dataCenter = require('./data-center');
var storage = require('./storage');
var util = require('./util');
var $ = require('jquery');
var events = require('./events');
var Icon = require('./icon');
var HelpIcon = require('./help-icon');
var CloseBtn = require('./close-btn');

function getCAType(type) {
  if (type === 'crt' || type === 'pem') {
    return type;
  }
  return 'cer';
}

var HttpsSettings = React.forwardRef(function HttpsSettings(props, ref) {
  var rootCADialogRef = React.useRef(null);
  var certsInfoDialogRef = React.useRef(null);
  var loadingCertsRef = React.useRef(false);

  var _React$useState = React.useState({
    caType: getCAType(storage.get('caType')),
    caFullUrl: undefined
  }),
      state = _React$useState[0],
      setState = _React$useState[1];

  var selectCAType = React.useCallback(function (e) {
    var caType = getCAType(e.target.value);
    setState(function (prev) { return Object.assign({}, prev, { caType: caType }); });
    storage.set('caType', caType);
  }, []);

  var selectCAUrl = React.useCallback(function (e) {
    setState(function (prev) { return Object.assign({}, prev, { caFullUrl: e.target.value }); });
  }, []);

  var show = React.useCallback(function () {
    $(rootCADialogRef.current).modal('show');
  }, []);

  var showCustomCertsInfo = React.useCallback(function () {
    if (loadingCertsRef.current) {
      return;
    }
    loadingCertsRef.current = true;
    dataCenter.certs.all(function (data, xhr) {
      loadingCertsRef.current = false;
      if (!data) {
        util.showSystemError(xhr);
        return;
      }
      certsInfoDialogRef.current.show(data.certs, data.dir);
    });
  }, []);

  React.useEffect(function () {
    events.on('showCustomCerts', showCustomCertsInfo);
    return function () {
      events.off('showCustomCerts', showCustomCertsInfo);
    };
  }, []);

  React.useImperativeHandle(ref, function () {
    return {
      show: show
    };
  }, []);

  var caHash = props.caHash;
  var port = props.port;
  var caUrlList = props.caUrlList;
  var multiEnv = props.multiEnv;
  var interceptHttpsConnects = props.interceptHttpsConnects;
  var enableHttp2 = props.enableHttp2;
  var onEnableHttps = props.onEnableHttps;
  var onEnableHttp2 = props.onEnableHttp2;
  var caType = state.caType;
  var caFullUrl = state.caFullUrl;
  var caUrl = 'cgi-bin/rootca';
  var caShortUrl = 'http://rootca.pro/';

  if (caType !== 'cer') {
    caUrl += '?type=' + caType;
    caShortUrl += caType;
  }

  return (
    <div ref={rootCADialogRef} className="modal fade w-https-dialog">
      <div className="modal-dialog">
        <div className="modal-content">
          <div className="modal-body">
            <CloseBtn />
            <div style={{marginBottom: 10}}>
              <HelpIcon docsUrl="gui/https.html" />
              <a
                className="w-download-rootca"
                title={caShortUrl}
                href={caUrl}
                target="downloadTargetFrame"
              >
                  Download RootCA
              </a>
              <select className="w-root-ca-type" value={caType} onChange={selectCAType}>
                <option value="crt">rootCA.crt</option>
                <option value="cer">rootCA.cer</option>
                <option value="pem">rootCA.pem</option>
              </select>
            </div>
            <div className="w-root-ca-url-wrap">
              <select className="w-root-ca-url" value={caFullUrl} onChange={selectCAUrl}>
                <option value="">{caShortUrl} (PROXY REQUIRED)</option>
                {caUrlList.map(function (url) {
                  url = url[0] === 'h' ? url : 'http://' + url + ':' + port;
                  url += '/cgi-bin/rootca' + (caType === 'cer' ? '' : '?type=' + caType);
                  return <option value={url}>{url}</option>;
                })}
              </select>
              <Icon title="Copy Root CA URL" name="copy" className="w-copy-text-with-tips" data-clipboard-text={caFullUrl || caShortUrl} />
            </div>
            <a
              href={caUrl}
              target="downloadTargetFrame"
            >
              <QRCodeImg url={caFullUrl || caShortUrl + caHash} />
            </a>
            <div className="w-https-settings">
              <p>
                <label
                  title={
                    multiEnv
                      ? 'Use \'pattern enable://capture\' in rules to enable HTTPS'
                      : undefined
                  }
                >
                  <input
                    disabled={multiEnv}
                    checked={interceptHttpsConnects}
                    onChange={onEnableHttps}
                    type="checkbox"
                    className="w-va-mdl"
                  />
                  <span className="w-va-mdl w-mrl-5">
                      Enable HTTPS (Capture Tunnel Traffic)
                  </span>
                </label>
              </p>
              <p>
                <label>
                  <input
                    checked={dataCenter.supportH2 && enableHttp2}
                    onChange={onEnableHttp2}
                    type="checkbox"
                    className="w-va-mdl"
                  />
                  <span className="w-va-mdl w-mrl-5">
                    Enable HTTP/2
                  </span>
                </label>
              </p>
              <a
                draggable="false"
                style={{
                  color: dataCenter.hasInvalidCerts ? 'var(--c-error)' : undefined
                }}
                onClick={showCustomCertsInfo}
              >
                  Custom Certs Settings
              </a>
              <CertsInfoDialog ref={certsInfoDialogRef} />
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
        </div>
      </div>
    </div>
  );
});

module.exports = HttpsSettings;
