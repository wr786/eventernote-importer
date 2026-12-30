// ==UserScript==
// @name         Eventernote Importer
// @namespace    eventernote-ticketdive-importer
// @version      0.2.7
// @homepageURL  https://github.com/wr786/eventernote-importer
// @supportURL   https://github.com/wr786/eventernote-importer/issues
// @updateURL    https://raw.githubusercontent.com/wr786/eventernote-importer/main/eventernote-ticketdive.meta.js
// @downloadURL  https://raw.githubusercontent.com/wr786/eventernote-importer/main/eventernote-ticketdive.user.js
// @description  支持 TicketDive / TIGET / LivePocket / Ticket Village / TimeTree；解析、核对并填写 Eventernote。
// @match        https://www.eventernote.com/events/add*
// @match        https://www.eventernote.com/events/*/edit*
// @match        https://eventernote.com/events/add*
// @match        https://eventernote.com/events/*/edit*
// @match        https://ticketdive.com/event/*
// @match        https://tiget.net/events/*
// @match        https://livepocket.jp/e/*
// @match        https://t.livepocket.jp/e/*
// @match        https://ticketvillage.jp/events/*
// @match        https://timetreeapp.com/public_calendars/*/events/*
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_deleteValue
// @grant        GM_xmlhttpRequest
// @connect      ticketdive.com
// @connect      tiget.net
// @connect      livepocket.jp
// @connect      t.livepocket.jp
// @connect      ticketvillage.jp
// @connect      timetreeapp.com
// @run-at       document-idle
// ==/UserScript==
