require('../css/image-view.css');
var React = require('react');
var util = require('./util');

var isClient = util.getQuery().mode === 'client';
var hasWebView = function() {
  return isClient && window.WebView && window.WebView.name === 'WebViewElement';
};

function getPreviewUrl(imgSrc, data) {
  var curData = !imgSrc && hasWebView() && data;
  if (!curData || !curData.res.base64) {
    return;
  }
  return util.getPreviewUrl(curData);
}

var ImageView = React.memo(function ImageView(props) {
  var previewUrl = getPreviewUrl(props.imgSrc, props.data);
  var isImg = props.imgSrc && !previewUrl;

  function preview() {
    util.openPreview(props.data);
  }

  function getPreviewElem(previewUrl) {
    if (previewUrl) {
      return <webview src={previewUrl} className="fill" />;
    }
    if (props.imgSrc) {
      return <img src={props.imgSrc} />;
    }
    if (props.data) {
      return <a className="w-image-link" onClick={preview}>Preview page in new window</a>;
    }
  }

  return (
    <div
      className={'fill w-image-view' + (previewUrl ? ' w-image-webview' : '') +
        (props.hide ? ' hide' : '') + (isImg ? ' w-image-bg' : '')}
    >
      {previewUrl || props.imgSrc ? <div className="w-textarea-bar">
        <a onClick={preview}>Open in new window</a>
      </div> : undefined}
      {getPreviewElem(previewUrl)}
    </div>
  );
});

module.exports = ImageView;
