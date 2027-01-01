"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.reportedNote = exports.allianceReport = exports.ProposeAlliance = exports.LeaveAlliance = exports.AnswerAlliance = exports.allianceRules = exports.allianceRuleIds = exports.Betrayed = exports.NUMBERS = exports.Alliances = exports.allianceNotes = exports.AllianceNoteRegistry = exports.AllianceNote = exports.Alliance = void 0;
// The treaty itself, for whoever tells it from another.
var Alliance_1 = require("@civ-clone/base-diplomacy-declaration-alliance/Alliance");
Object.defineProperty(exports, "Alliance", { enumerable: true, get: function () { return Alliance_1.Alliance; } });
var AllianceNote_1 = require("./AllianceNote");
Object.defineProperty(exports, "AllianceNote", { enumerable: true, get: function () { return AllianceNote_1.AllianceNote; } });
Object.defineProperty(exports, "AllianceNoteRegistry", { enumerable: true, get: function () { return AllianceNote_1.AllianceNoteRegistry; } });
Object.defineProperty(exports, "allianceNotes", { enumerable: true, get: function () { return AllianceNote_1.allianceNotes; } });
var alliances_1 = require("./alliances");
Object.defineProperty(exports, "Alliances", { enumerable: true, get: function () { return alliances_1.Alliances; } });
Object.defineProperty(exports, "NUMBERS", { enumerable: true, get: function () { return alliances_1.NUMBERS; } });
var Rules_1 = require("./Rules");
Object.defineProperty(exports, "Betrayed", { enumerable: true, get: function () { return Rules_1.Betrayed; } });
var allianceRules_1 = require("./allianceRules");
Object.defineProperty(exports, "allianceRuleIds", { enumerable: true, get: function () { return allianceRules_1.allianceRuleIds; } });
Object.defineProperty(exports, "allianceRules", { enumerable: true, get: function () { return allianceRules_1.allianceRules; } });
var PlayerActions_1 = require("./PlayerActions");
Object.defineProperty(exports, "AnswerAlliance", { enumerable: true, get: function () { return PlayerActions_1.AnswerAlliance; } });
Object.defineProperty(exports, "LeaveAlliance", { enumerable: true, get: function () { return PlayerActions_1.LeaveAlliance; } });
Object.defineProperty(exports, "ProposeAlliance", { enumerable: true, get: function () { return PlayerActions_1.ProposeAlliance; } });
var report_1 = require("./report");
Object.defineProperty(exports, "allianceReport", { enumerable: true, get: function () { return report_1.allianceReport; } });
Object.defineProperty(exports, "reportedNote", { enumerable: true, get: function () { return report_1.reportedNote; } });
//# sourceMappingURL=index.js.map