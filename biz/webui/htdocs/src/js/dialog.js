var $ = (window.jQuery = require('jquery'));
var React = require('react');
var ReactDOM = require('react-dom');

var Modal = require('bootstrap/js/dist/modal');

var Dialog = React.forwardRef(function Dialog(props, ref) {
  var containerRef = React.useRef(null);
  var modalRef = React.useRef(null);
  var isVisibleRef = React.useRef(false);
  var propsRef = React.useRef(props);
  propsRef.current = props;

  // Create the container element once (lazy init)
  // Append to body synchronously so children can access iframe.contentWindow
  // in componentDidMount (which runs before parent useEffect)
  if (!containerRef.current) {
    var div = document.createElement('div');
    var clazz = props.fullCustom ? ' w-custom-dialog' : '';
    div.className =
      'modal fade' + clazz + (props.wstyle ? ' ' + props.wstyle : '');
    document.body.appendChild(div);
    containerRef.current = div;
  }

  var onVisibleChange = React.useCallback(function (visible) {
    var fn = propsRef.current.onVisibleChange;
    if (typeof fn === 'function') {
      fn(visible);
    }
  }, []);

  var show = React.useCallback(function () {
    var container = containerRef.current;
    if (container.classList.contains('show')) {
      return;
    }
    isVisibleRef.current = true;
    onVisibleChange(true);
    modalRef.current.show();
  }, []);

  var hide = React.useCallback(function () {
    modalRef.current && modalRef.current.hide();
  }, []);

  var isVisible = React.useCallback(function () {
    return isVisibleRef.current;
  }, []);

  var destroy = React.useCallback(function () {
    hide();
    if (modalRef.current) {
      modalRef.current.dispose();
      modalRef.current = null;
    }
    var container = containerRef.current;
    if (container && container.parentNode) {
      container.parentNode.removeChild(container);
    }
  }, []);

  React.useImperativeHandle(ref, function () {
    return {
      show: show,
      hide: hide,
      isVisible: isVisible,
      destroy: destroy,
      container: containerRef.current
    };
  }, []);

  React.useEffect(function () {
    var container = containerRef.current;

    var modal = new Modal(
      container,
      propsRef.current.disableBackdrop ? { backdrop: false } : {}
    );
    modalRef.current = modal;

    if (typeof propsRef.current.customRef === 'function') {
      propsRef.current.customRef({
        show: show,
        hide: hide,
        isVisible: isVisible,
        destroy: destroy,
        container: container
      });
    }

    $(container).on('hidden.bs.modal', function () {
      var cb = propsRef.current.onClose;
      if (typeof cb === 'function') {
        cb();
      }
    });
    $(container).on('hide.bs.modal', function () {
      isVisibleRef.current = false;
      onVisibleChange(false);
    });
    $(container).on('show.bs.modal', function () {
      isVisibleRef.current = true;
      onVisibleChange(true);
    });
    $(container).on('shown.bs.modal', function () {
      var cb = propsRef.current.onShow;
      if (typeof cb === 'function') {
        cb({ show: show, hide: hide, isVisible: isVisible, destroy: destroy, container: container });
      }
    });

    return function () {
      if (modalRef.current) {
        modalRef.current.dispose();
        modalRef.current = null;
      }
      if (container.parentNode) {
        container.parentNode.removeChild(container);
      }
    };
  }, []);

  var className = props.wclassName;
  var style;
  if (props.width) {
    style = style || {};
    style.width = props.width;
  }
  if (props.fullCustom && props.height) {
    style = style || {};
    style.height = props.height;
  }

  return ReactDOM.createPortal(
    <div
      style={style}
      className={'modal-dialog' + (className ? ' ' + className : '')}
    >
      <div className="modal-content">{props.children}</div>
    </div>,
    containerRef.current
  );
});

module.exports = Dialog;
