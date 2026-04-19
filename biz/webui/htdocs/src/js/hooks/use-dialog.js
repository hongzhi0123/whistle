var $ = require('jquery');
var React = require('react');
var ReactDOM = require('react-dom');
var Modal = require('bootstrap/js/dist/modal');

/**
 * useDialog — Custom hook that wraps Bootstrap Modal lifecycle.
 *
 * Replaces the class-based Dialog component pattern:
 *  - Creates a DOM container (div) appended to document.body
 *  - Initialises a Bootstrap Modal instance
 *  - Tracks visibility via modal events
 *  - Cleans up on unmount (dispose modal, remove container)
 *
 * @param {Object} options
 * @param {string}  [options.wstyle]          - Extra CSS class(es) for the container
 * @param {boolean} [options.fullCustom]      - If true, adds 'w-custom-dialog' class
 * @param {boolean} [options.disableBackdrop] - If true, disables the backdrop
 * @param {Function} [options.onClose]        - Called after the modal is fully hidden
 * @param {Function} [options.onShow]         - Called after the modal is fully shown
 * @param {Function} [options.onVisibleChange] - Called with (isVisible) on show/hide
 *
 * @returns {{
 *   containerRef: React.MutableRefObject<HTMLDivElement>,
 *   show: Function,
 *   hide: Function,
 *   isVisible: Function,
 *   destroy: Function,
 *   renderPortal: Function
 * }}
 *
 * Usage (in a functional component):
 *
 *   var dialog = useDialog({ wstyle: 'w-certs-dialog', onClose: handleClose });
 *
 *   // Render the dialog content via portal:
 *   return dialog.renderPortal(
 *     <div className="modal-dialog">
 *       <div className="modal-content">...</div>
 *     </div>
 *   );
 *
 *   // Imperative control:
 *   dialog.show();
 *   dialog.hide();
 *   dialog.isVisible(); // => boolean
 */
function useDialog(options) {
  options = options || {};

  // Stable refs that persist across renders
  var containerRef = React.useRef(null);
  var modalRef = React.useRef(null);
  var isVisibleRef = React.useRef(false);
  var callbacksRef = React.useRef(options);

  // Keep callbacks ref up to date without re-running effects
  callbacksRef.current = options;

  // Create the container element once (lazy init via ref)
  if (!containerRef.current) {
    var div = document.createElement('div');
    var clazz = options.fullCustom ? ' w-custom-dialog' : '';
    div.className = 'modal fade' + clazz + (options.wstyle ? ' ' + options.wstyle : '');
    containerRef.current = div;
  }

  // Mount container, create Modal, bind events; clean up on unmount
  React.useEffect(function () {
    var container = containerRef.current;
    document.body.appendChild(container);

    var modal = new Modal(
      container,
      callbacksRef.current.disableBackdrop ? { backdrop: false } : {}
    );
    modalRef.current = modal;

    function onHidden() {
      var cb = callbacksRef.current;
      if (typeof cb.onClose === 'function') {
        cb.onClose();
      }
    }

    function onHide() {
      isVisibleRef.current = false;
      var cb = callbacksRef.current;
      if (typeof cb.onVisibleChange === 'function') {
        cb.onVisibleChange(false);
      }
    }

    function onShow() {
      isVisibleRef.current = true;
      var cb = callbacksRef.current;
      if (typeof cb.onVisibleChange === 'function') {
        cb.onVisibleChange(true);
      }
    }

    function onShown() {
      var cb = callbacksRef.current;
      if (typeof cb.onShow === 'function') {
        cb.onShow();
      }
    }

    var $container = $(container);
    $container.on('hidden.bs.modal', onHidden);
    $container.on('hide.bs.modal', onHide);
    $container.on('show.bs.modal', onShow);
    $container.on('shown.bs.modal', onShown);

    return function () {
      $container.off('hidden.bs.modal', onHidden);
      $container.off('hide.bs.modal', onHide);
      $container.off('show.bs.modal', onShow);
      $container.off('shown.bs.modal', onShown);
      if (modalRef.current) {
        modalRef.current.dispose();
        modalRef.current = null;
      }
      if (container.parentNode) {
        container.parentNode.removeChild(container);
      }
    };
  }, []); // run once on mount

  var show = React.useCallback(function () {
    var container = containerRef.current;
    if (container && !container.classList.contains('show')) {
      isVisibleRef.current = true;
      var cb = callbacksRef.current;
      if (typeof cb.onVisibleChange === 'function') {
        cb.onVisibleChange(true);
      }
      modalRef.current && modalRef.current.show();
    }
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

  /**
   * Render children into the modal container via React Portal.
   * @param {React.ReactNode} children - The modal dialog content
   * @returns {React.ReactPortal}
   */
  var renderPortal = React.useCallback(function (children) {
    return ReactDOM.createPortal(children, containerRef.current);
  }, []);

  return {
    containerRef: containerRef,
    show: show,
    hide: hide,
    isVisible: isVisible,
    destroy: destroy,
    renderPortal: renderPortal
  };
}

module.exports = useDialog;
