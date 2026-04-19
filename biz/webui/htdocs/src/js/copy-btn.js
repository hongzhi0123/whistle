var React = require('react');

function CopyBtn(props) {
  var [copied, setCopied] = React.useState(false);
  var btnRef = React.useRef(null);

  const handleLeave = () => {
    setCopied(false);
  };

  const handleCopy = () => {
    setCopied(true);
  };

  const handleText = () => {
    var value = props.value;
    if (typeof value === 'function') {
      btnRef.current.setAttribute('data-clipboard-text', value() || '');
    }
  };

  if (!props.value) {
    return null;
  }
  return (
    <a
      ref={btnRef}
      onMouseLeave={handleLeave}
      onMouseEnter={handleText}
      onClick={handleCopy}
      className={'w-copy-btn' + (copied ? ' w-copied-text' : ' w-copy-text')}
      draggable="false"
      title={props.title}
      data-clipboard-text={props.value || ''}
    >
      {(copied ? 'Copied' : 'Copy') + (props.name || '')}
    </a>
  );
}

module.exports = CopyBtn;
