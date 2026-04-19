require('../css/about.css');
var React = require('react');
var { useState, useEffect, useRef } = require('react');
var Dialog = require('./dialog');
var dataCenter = require('./data-center');
var storage = require('./storage');
var util = require('./util');
var events = require('./events');
var Icon = require('./icon');
var CloseBtn = require('./close-btn');

var isElectron = util.isElectron;
var clientName = isElectron ? 'electron' : 'nodejs';

var About = (props) => {
  var [state, setState] = useState({});
  var [_hasUpdate, set_HasUpdate] = useState(false);
  var aboutDialogRef = useRef(null);
  
  var hasNewVersion = (data) => {
    var clientVersion = props.clientVersion;
    var flag = util.compareVersion(data.latestVersion, data.version);
    var newState = { ...state, _hasNewWhistle: flag };
    newState._hasNewClient = 0;
    flag = flag && util.compareVersion(data.latestVersion, storage.get('latestVersion'));
    if (!flag && clientVersion && data.latestClientVersion) {
      newState._hasNewClient = util.compareVersion(data.latestClientVersion, clientVersion);
      return newState._hasNewClient &&
      util.compareVersion(data.latestClientVersion, storage.get('latestClientVersion'));
    }
    return flag;
  };

  var checkUpdate = (hasNew) => {
    if (props.onCheckUpdate) {
      if ((!_hasUpdate && !hasNew) || hasNew !== _hasUpdate) {
        set_HasUpdate(hasNew);
        props.onCheckUpdate(hasNew);
      }
    }
    return hasNew;
  };

  var checkUpdateClient = (e) => {
    if (state._hasNewClient && dataCenter.showLatestClientVersion()) {
      e.preventDefault();
    }
  };

  var showAboutInfo = () => {
    showDialog();
    var onClick = props.onClick;
    if (typeof onClick === 'function') {
      onClick();
    }

    dataCenter.checkUpdate(function (data) {
      if (data && data.ec === 0) {
        if (data.latestVersion) {
          storage.set('latestVersion', data.latestVersion);
        }
        if (data.latestClientVersion) {
          storage.set('latestClientVersion', data.latestClientVersion);
        }
        var newState = {
          version: data.version,
          latestVersion: data.latestVersion,
          latestClientVersion: data.latestClientVersion,
          hasUpdate: checkUpdate(hasNewVersion(data))
        };
        setState(newState);
      }
    });
  };

  var showDialog = () => {
    if (aboutDialogRef.current && aboutDialogRef.current.show) {
      aboutDialogRef.current.show();
    }
  };

  var hideDialog = () => {
    if (aboutDialogRef.current && aboutDialogRef.current.hide) {
      aboutDialogRef.current.hide();
    }
  };

  useEffect(() => {
    var updateVersion = function(data) {
      var newState = {
        version: data.version,
        latestVersion: data.latestVersion,
        latestClientVersion: data.latestClientVersion,
        hasUpdate: checkUpdate(hasNewVersion(data))
      };
      setState(newState);
    };
    
    dataCenter.getInitialData(updateVersion);
    
    var eventHandler = function(_, data) {
      updateVersion(data);
    };
    events.on('updateVersion', eventHandler);
    
    // Cleanup
    return () => {
      // Note: We can't remove the event listener directly as the events module doesn't expose removal
    };
  }, []);

  var localState = state;
  var version = localState.version;
  var latest = localState.latestVersion;
  var latestClient = localState.latestClientVersion;
  var clientVersion = props.clientVersion;
  var hasNewWhistle = localState._hasNewWhistle;
  var hasNewClient = localState._hasNewClient;

  return (
    <a
      draggable="false"
      onClick={showAboutInfo}
      className="w-about-menu"
    >
      {localState.hasUpdate ? <i className="w-new-version-icon" /> : null}
      <Icon name="info-sign" />About
      <Dialog ref={aboutDialogRef} wstyle="w-about-dialog">
        <div className="modal-body w-about-has-plugins">
          <CloseBtn />
          <img alt="logo" src="img/whistle.png?v=2016" />
          <span className="w-about-dialog-ctn">
            <span className="w-about-dialog-title">
              Whistle for Web Developers
            </span>
            {clientVersion ? 'Client Version: ' : null}
            {clientVersion ? <a
              className="w-about-version"
              title="View CHANGELOG"
              href="https://github.com/avwo/whistle-client/blob/main/CHANGELOG.md"
              target="_blank" rel="noreferrer"
            >
              {clientVersion}
            </a> : null}
            {hasNewClient ? <a
              className="w-new-version"
              title="Update Whistle Client"
              onClick={checkUpdateClient}
              href={util.UPDATE_URL}
              target="_blank" rel="noreferrer"
            >
              (NEW: {latestClient})
            </a> : null}
            {clientVersion ? <br /> : null}
            {clientVersion ? 'Whistle Version: ' : 'Version: '}
            <a
              className="w-about-version"
              title="View CHANGELOG"
              onClick={util.openChangeLog}
            >
              {version}
            </a>
            {hasNewWhistle ? <a
              className="w-new-version"
              title={clientVersion ? 'Update Whistle Client' : 'Update Whistle'}
              onClick={checkUpdateClient}
              href={util.UPDATE_URL}
              target="_blank" rel="noreferrer"
            >
              (NEW: {latest})
            </a> : null}
            <br />
            Visit{' '}
            <a
              className="w-about-url"
              href={util.getDocUrl() + '?type=' + clientName + '&version=' + version}
              target="_blank" rel="noreferrer"
            >
              https://wproxy.org
            </a>
          </span>
        </div>
        <div className="modal-footer">
          {hasNewWhistle || hasNewClient ? (
            <a
              className="btn btn-primary"
              title={clientVersion ? 'Update Whistle Client' : 'Update Whistle'}
              onClick={checkUpdateClient}
              href={util.UPDATE_URL}
              target="_blank" rel="noreferrer"
            >
              Update Now
            </a>
          ) : null}
          <button
            type="button"
            className="btn btn-secondary"
            data-bs-dismiss="modal"
          >
            Close
          </button>
        </div>
      </Dialog>
    </a>
  );
};

module.exports = About;