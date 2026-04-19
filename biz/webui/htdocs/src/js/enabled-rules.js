var React = require('react');
var util = require('./util');
var Properties = require('./properties');
var Empty = require('./empty');
var Dialog = require('./dialog');
var CloseBtn = require('./close-btn');

var EnabledRulesDialog = React.forwardRef(function EnabledRulesDialog(props, ref) {
  var dialogRef = React.useRef(null);
  var _React$useState = React.useState({ list: [] }),
      state = _React$useState[0],
      setState = _React$useState[1];

  function hide() {
    dialogRef.current.hide();
  }

  function handleClickLocate(rule) {
    hide();
    util.handleClickLocate(rule);
  }

  React.useImperativeHandle(ref, function () {
    return {
      show: function (list) {
        dialogRef.current.show();
        setState({ list: list });
      },
      hide: hide
    };
  }, []);

  var list = state.list || [];

  return (
    <Dialog ref={dialogRef} wstyle="w-enabled-rules-dialog">
      <div className="modal-header">
        <h4>Enabled Rules</h4>
        <CloseBtn />
      </div>
      {list.length ? <Properties
        name="Rules"
        wrapClass="box fill w-enabled-rules"
        onClickLocate={handleClickLocate}
        modal={list}
      /> : <Empty />}
    </Dialog>
  );
});

module.exports = EnabledRulesDialog;
