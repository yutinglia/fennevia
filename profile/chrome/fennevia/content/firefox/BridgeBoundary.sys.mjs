// src/firefox/bridge-boundary.ts
var e = /^[A-Za-z0-9._+-]{1,64}$/u, t = /^window-[a-z0-9-]{1,64}$/u, n = /^FENNEVIA_[A-Z0-9_]{1,95}$/u, r = /^[A-Za-z][A-Za-z0-9:-]{0,63}$/u, i = /^[a-z][a-z0-9-]{0,31}$/u, a = /^[a-z][a-z0-9-]{0,31}-registry-[1-9][0-9]*-handle-[1-9][0-9]*$/u, o = /^[a-z][a-z0-9-]{0,95}$/u, s = /^[A-Za-z][A-Za-z0-9.[\]-]{0,127}$/u, c = new Set(), l = new WeakMap(), u = 0, d = (e) => typeof e == "object" && !!e || typeof e == "function", f = (e) => typeof e == "object" && !!e, p = (e) => f(e) && typeof e.addEventListener == "function" && typeof e.removeEventListener == "function", m = (t) => {
	let n = String(t ?? "");
	return e.test(n) ? n : "unknown";
}, h = (e) => Object.freeze({
	buildId: m(e?.buildId),
	firefoxVersion: m(e?.firefoxVersion),
	windowKind: e?.windowKind === "private" ? "private" : "normal"
}), g = class extends Error {
	constructor({ cause: e, code: t, context: r, phase: i, symbol: a }) {
		let c = n.test(t) ? t : "FENNEVIA_FIREFOX_BRIDGE_ERROR_INVALID";
		super(c);
		let l = h(r);
		Object.defineProperties(this, {
			cause: {
				configurable: !0,
				enumerable: !1,
				value: e
			},
			fenneviaBuildId: {
				enumerable: !1,
				value: l.buildId
			},
			fenneviaCode: {
				enumerable: !1,
				value: c
			},
			fenneviaFirefoxVersion: {
				enumerable: !1,
				value: l.firefoxVersion
			},
			fenneviaPhase: {
				enumerable: !1,
				value: o.test(i) ? i : "firefox-bridge-error"
			},
			fenneviaSymbol: {
				enumerable: !1,
				value: s.test(a) ? a : "firefox.unknown"
			},
			fenneviaWindowKind: {
				enumerable: !1,
				value: l.windowKind
			},
			name: {
				configurable: !0,
				enumerable: !1,
				value: "FenneviaFirefoxBridgeError"
			}
		});
	}
};
function _(e) {
	return e instanceof g || f(e) && e.name === "FenneviaFirefoxBridgeError" && typeof e.fenneviaCode == "string" && typeof e.fenneviaPhase == "string" && typeof e.fenneviaSymbol == "string";
}
function v(e) {
	if (!_(e)) throw TypeError("FENNEVIA_FIREFOX_DIAGNOSTIC_ERROR_INVALID");
	return Object.freeze({
		buildId: e.fenneviaBuildId,
		code: e.fenneviaCode,
		firefoxVersion: e.fenneviaFirefoxVersion,
		phase: e.fenneviaPhase,
		symbol: e.fenneviaSymbol,
		windowKind: e.fenneviaWindowKind
	});
}
var y = (e, t, n, r, i) => new g({
	cause: i,
	code: e,
	context: r,
	phase: t,
	symbol: n
});
function b(e) {
	if (typeof e != "function") throw TypeError("FENNEVIA_FIREFOX_DISPOSER_INVALID");
	let t = !0;
	return Object.freeze(() => t ? (t = !1, e(), !0) : !1);
}
function x({ listener: e, options: t, target: n, type: i }) {
	if (!p(n) || typeof e != "function" || !r.test(i)) throw TypeError("FENNEVIA_FIREFOX_SUBSCRIPTION_INVALID");
	return n.addEventListener(i, e, t), b(() => {
		n.removeEventListener(i, e, t);
	});
}
function S({ context: e, kind: t }) {
	if (!i.test(t)) throw TypeError("FENNEVIA_FIREFOX_HANDLE_KIND_INVALID");
	let n = h(e), r = `${t}-registry-${++u}-handle-`, o = 0, s = !1, c = new WeakMap(), l = new Map(), f = (e) => {
		if (s) throw y("FENNEVIA_FIREFOX_HANDLE_REGISTRY_DISPOSED", e, `${t}.opaque-id`, n);
	}, p = (e, i) => {
		if (f(i), typeof e != "string" || !a.test(e)) throw y("FENNEVIA_FIREFOX_HANDLE_ID_INVALID", i, `${t}.opaque-id`, n);
		if (!e.startsWith(r)) throw y("FENNEVIA_FIREFOX_HANDLE_CONTEXT_MISMATCH", i, `${t}.opaque-id`, n);
		let o = l.get(e);
		if (!o) throw y("FENNEVIA_FIREFOX_HANDLE_STALE", i, `${t}.opaque-id`, n);
		return o;
	};
	return Object.freeze({
		dispose() {
			return !s && (s = !0, l.clear(), c = new WeakMap(), !0);
		},
		register(e) {
			if (f("firefox-handle-register"), !d(e)) throw y("FENNEVIA_FIREFOX_HANDLE_INVALID", "firefox-handle-register", `${t}.native-handle`, n);
			let i = c.get(e);
			if (i) return i;
			let a = `${r}${++o}`;
			return c.set(e, a), l.set(a, e), a;
		},
		release(e) {
			let t = p(e, "firefox-handle-release");
			return l.delete(e), c.delete(t), !0;
		},
		resolve(e) {
			return p(e, "firefox-handle-resolve");
		},
		snapshot() {
			return Object.freeze({
				activeHandleCount: l.size,
				disposed: s,
				kind: t
			});
		}
	});
}
var C = Object.freeze([
	Object.freeze({
		isAvailable: f,
		name: "firefox.g-browser",
		read: (e) => e.gBrowser,
		requirement: "required",
		symbol: "window.gBrowser"
	}),
	Object.freeze({
		isAvailable: Array.isArray,
		name: "firefox.tabs",
		read: (e) => f(e.gBrowser) ? e.gBrowser.tabs : void 0,
		requirement: "required",
		symbol: "window.gBrowser.tabs"
	}),
	Object.freeze({
		isAvailable: p,
		name: "firefox.tab-events",
		read: (e) => f(e.gBrowser) ? e.gBrowser.tabContainer : void 0,
		requirement: "required",
		symbol: "window.gBrowser.tabContainer"
	}),
	Object.freeze({
		isAvailable: d,
		name: "firefox.selected-browser",
		read: (e) => f(e.gBrowser) ? e.gBrowser.selectedBrowser : void 0,
		requirement: "required",
		symbol: "window.gBrowser.selectedBrowser"
	}),
	Object.freeze({
		isAvailable: (e) => e === !0,
		name: "firefox.web-navigation",
		read: (e) => {
			let t = f(e.gBrowser) ? e.gBrowser.selectedBrowser : void 0;
			return d(t) && "webNavigation" in t;
		},
		requirement: "optional",
		symbol: "window.gBrowser.selectedBrowser.webNavigation"
	})
]), w = (e) => Object.freeze(C.map((t) => {
	let n = !1, r;
	try {
		n = t.isAvailable(t.read(e));
	} catch (e) {
		r = e;
	}
	return Object.freeze({
		...r === void 0 ? {} : { cause: r },
		snapshot: Object.freeze({
			available: n,
			name: t.name,
			requirement: t.requirement,
			symbol: t.symbol
		})
	});
}));
function T({ buildId: e, contextId: n, firefoxVersion: r, window: i, windowKind: a }) {
	let o = h({
		buildId: e,
		firefoxVersion: r,
		windowKind: a
	});
	if (!f(i) || !t.test(n) || a !== "normal" && a !== "private") throw y("FENNEVIA_FIREFOX_CONTEXT_INVALID", "firefox-context-create", "window", o);
	let s = i.document;
	if (!f(s) || s.documentURI !== "chrome://browser/content/browser.xhtml" || s.defaultView !== i) throw y("FENNEVIA_FIREFOX_CONTEXT_DOCUMENT_INVALID", "firefox-context-create", "window.document.defaultView", o);
	if (c.has(n) || l.has(i)) throw y("FENNEVIA_FIREFOX_CONTEXT_ALREADY_ACTIVE", "firefox-context-create", "window", o);
	c.add(n), l.set(i, n);
	let u = i, d = !1, p = new Set(), m = new Set(), g = () => {
		if (d || !u) throw y("FENNEVIA_FIREFOX_CONTEXT_DISPOSED", "firefox-context-access", "window", o);
		return u;
	}, _ = () => Object.freeze(w(g()).map((e) => e.snapshot));
	return Object.freeze({
		assertOwnsWindow(e) {
			if (e !== g()) throw y("FENNEVIA_FIREFOX_CONTEXT_WINDOW_MISMATCH", "firefox-context-access", "window", o);
			return !0;
		},
		assertRequiredCapabilities() {
			let e = w(g()), t = e.find((e) => e.snapshot.requirement === "required" && !e.snapshot.available);
			if (t) throw y("FENNEVIA_FIREFOX_CAPABILITY_MISSING", "firefox-bridge-capability", t.snapshot.symbol, o, t.cause);
			return Object.freeze(e.map((e) => e.snapshot));
		},
		createHandleRegistry(e) {
			g();
			let t = S({
				context: o,
				kind: e
			});
			return m.add(t), t;
		},
		dispose() {
			if (d) return !1;
			d = !0, c.delete(n), l.delete(i), u = null;
			let e;
			for (let t of Array.from(p).reverse()) try {
				t();
			} catch (t) {
				e ??= t;
			}
			p.clear();
			for (let t of m) try {
				t.dispose();
			} catch (t) {
				e ??= t;
			}
			if (m.clear(), e !== void 0) throw y("FENNEVIA_FIREFOX_CONTEXT_DISPOSE_FAILED", "firefox-context-dispose", "window", o, e);
			return !0;
		},
		getCapabilities: _,
		snapshot() {
			let e = d ? [] : _();
			return Object.freeze({
				buildId: o.buildId,
				capabilityCount: e.length,
				contextId: n,
				disposed: d,
				firefoxVersion: o.firefoxVersion,
				optionalCapabilityCount: e.filter((e) => e.requirement === "optional").length,
				registryCount: m.size,
				requiredCapabilityCount: e.filter((e) => e.requirement === "required").length,
				subscriptionCount: p.size,
				windowKind: o.windowKind
			});
		},
		subscribe(e, t, n, r) {
			g();
			let i = x({
				listener: n,
				options: r,
				target: e,
				type: t
			}), a = b(() => {
				p.delete(a), i();
			});
			return p.add(a), a;
		}
	});
}
var E = /^data:image\/(?:avif|gif|jpeg|png|vnd\.microsoft\.icon|webp|x-icon);base64,(?=[a-z0-9+/]+={0,2}$)(?:[a-z0-9+/]{4})*(?:[a-z0-9+/]{2}==|[a-z0-9+/]{3}=)?$/iu, D = "resource://gre/modules/PlacesUtils.sys.mjs", O = "moz-src:///browser/components/places/PlacesUIUtils.sys.mjs", k = Object.freeze([
	"bookmark-added",
	"bookmark-removed",
	"bookmark-moved",
	"bookmark-title-changed",
	"bookmark-url-changed",
	"favicon-changed"
]), A = /^[A-Za-z0-9_-]{12}$/u, j = new Set([
	"data:",
	"javascript:",
	"place:",
	"vbscript:"
]), M = (e) => typeof e == "object" && !!e, N = (e) => typeof e == "function", ee = (e) => {
	let t = e.snapshot();
	return Object.freeze({
		buildId: t.buildId,
		firefoxVersion: t.firefoxVersion,
		windowKind: t.windowKind
	});
}, P = (e, t, n, r, i) => new g({
	cause: i,
	code: t,
	context: ee(e),
	phase: n,
	symbol: r
}), F = (e, t, n, r) => {
	if (typeof t != "string" || !A.test(t)) throw P(e, "FENNEVIA_FIREFOX_BOOKMARK_GUID_INVALID", n, r);
	return t;
}, te = (e) => {
	let t = "", n = 0;
	for (let r of e) {
		if (n >= 160) break;
		t += r, n += 1;
	}
	return t;
}, ne = (e) => typeof e == "string" && e.length <= 262144 && E.test(e) ? e : void 0, I = (e, t, n, r, i) => {
	if (!M(t) || typeof t.guid != "string" || typeof t.parentGuid != "string" || typeof t.index != "number" || !Number.isSafeInteger(t.index) || t.index < 0 || typeof t.type != "number" || typeof t.title != "string" || (F(e, t.guid, r, "PlacesUtils.bookmarks.fetch.result.guid"), F(e, t.parentGuid, r, "PlacesUtils.bookmarks.fetch.result.parentGuid"), i !== void 0 && t.guid !== i || ![
		n.TYPE_BOOKMARK,
		n.TYPE_FOLDER,
		n.TYPE_SEPARATOR
	].includes(t.type) || t.type === n.TYPE_FOLDER && (!Number.isSafeInteger(t.childCount) || t.childCount < 0))) throw P(e, "FENNEVIA_FIREFOX_BOOKMARK_RECORD_INVALID", r, "PlacesUtils.bookmarks.fetch.result");
	return t;
}, re = (e, t, n) => {
	if (t.type === n.TYPE_BOOKMARK) return "bookmark";
	if (t.type === n.TYPE_FOLDER) return "folder";
	if (t.type === n.TYPE_SEPARATOR) return "separator";
	throw P(e, "FENNEVIA_FIREFOX_BOOKMARK_TYPE_INVALID", "firefox-bookmarks-snapshot", "PlacesUtils.bookmarks.TYPE_BOOKMARK");
}, ie = (e) => {
	if (!M(e) || typeof e.href != "string") return null;
	if (typeof e.protocol == "string") return e.protocol.toLowerCase();
	let t = e.href.indexOf(":");
	return t > 0 ? `${e.href.slice(0, t).toLowerCase()}:` : null;
};
// src/firefox/bookmarks/controller.ts
function L({ boundary: e, moduleLoader: t, onError: n, window: r }) {
	if (e.assertOwnsWindow(r), !M(r) || typeof t != "function" || typeof n != "function") throw P(e, "FENNEVIA_FIREFOX_BOOKMARKS_OPTIONS_INVALID", "firefox-bookmarks-create", "ChromeUtils.importESModule");
	let i, a;
	try {
		i = t(D), a = t(O);
	} catch (t) {
		throw P(e, "FENNEVIA_FIREFOX_BOOKMARKS_MODULE_LOAD_FAILED", "firefox-bookmarks-module-load", "ChromeUtils.importESModule", t);
	}
	let o = M(i) ? i.PlacesUtils : void 0, s = M(a) ? a.PlacesUIUtils : void 0, c = o, l = s, u = Object.freeze([
		Object.freeze({
			isAvailable: M,
			name: "firefox.places-utils",
			read: () => o,
			symbol: "PlacesUtils"
		}),
		Object.freeze({
			isAvailable: M,
			name: "firefox.places-bookmarks",
			read: () => c?.bookmarks,
			symbol: "PlacesUtils.bookmarks"
		}),
		Object.freeze({
			isAvailable: N,
			name: "firefox.places-bookmarks-fetch",
			read: () => c?.bookmarks?.fetch,
			symbol: "PlacesUtils.bookmarks.fetch"
		}),
		Object.freeze({
			isAvailable: (e) => Array.isArray(e) && e.length === 4 && e.every((e) => typeof e == "string" && A.test(e)),
			name: "firefox.places-bookmark-roots",
			read: () => c?.bookmarks?.userContentRoots,
			symbol: "PlacesUtils.bookmarks.userContentRoots"
		}),
		Object.freeze({
			isAvailable: N,
			name: "firefox.places-root-title",
			read: () => c?.bookmarks?.getLocalizedTitle,
			symbol: "PlacesUtils.bookmarks.getLocalizedTitle"
		}),
		Object.freeze({
			isAvailable: M,
			name: "firefox.places-observers",
			read: () => c?.observers,
			symbol: "PlacesUtils.observers"
		}),
		...["addListener", "removeListener"].map((e) => Object.freeze({
			isAvailable: N,
			name: `firefox.places-observers-${e.toLowerCase()}`,
			read: () => c?.observers?.[e],
			symbol: `PlacesUtils.observers.${e}`
		})),
		Object.freeze({
			isAvailable: M,
			name: "firefox.places-ui-utils",
			read: () => s,
			symbol: "PlacesUIUtils"
		}),
		Object.freeze({
			isAvailable: N,
			name: "firefox.places-node-conversion",
			read: () => l?.promiseNodeLikeFromFetchInfo,
			symbol: "PlacesUIUtils.promiseNodeLikeFromFetchInfo"
		}),
		Object.freeze({
			isAvailable: N,
			name: "firefox.places-open-node",
			read: () => l?.openNodeIn,
			symbol: "PlacesUIUtils.openNodeIn"
		}),
		Object.freeze({
			isAvailable: N,
			name: "firefox.places-organizer",
			read: () => M(r.PlacesCommandHook) ? r.PlacesCommandHook.showPlacesOrganizer : void 0,
			symbol: "window.PlacesCommandHook.showPlacesOrganizer"
		}),
		Object.freeze({
			isAvailable: N,
			name: "firefox.places-favicon-query",
			read: () => c?.favicons?.getFaviconForPage,
			requirement: "optional",
			symbol: "PlacesUtils.favicons.getFaviconForPage"
		}),
		Object.freeze({
			isAvailable: N,
			name: "firefox.places-favicon-uri",
			read: () => M(r.Services) && M(r.Services.io) ? r.Services.io.newURI : void 0,
			requirement: "optional",
			symbol: "window.Services.io.newURI"
		})
	]), d = r, f = !1, p = null, m = !1, h = 0, g = new Set(), v = e.createHandleRegistry("bookmark"), y = new Map(), x = new Map(), S = () => {
		if (f || !d) throw P(e, "FENNEVIA_FIREFOX_BOOKMARKS_DISPOSED", "firefox-bookmarks-access", "window");
		if (p) throw p;
		return e.assertOwnsWindow(d), d;
	}, C = () => Object.freeze(u.map((e) => {
		let t = !1, n;
		try {
			t = e.isAvailable(e.read());
		} catch (e) {
			n = e;
		}
		return Object.freeze({
			...n === void 0 ? {} : { cause: n },
			snapshot: Object.freeze({
				available: t,
				name: e.name,
				requirement: e.requirement ?? "required",
				symbol: e.symbol
			})
		});
	})), w = () => {
		S();
		let t = C(), n = t.find((e) => e.snapshot.requirement === "required" && !e.snapshot.available);
		if (n) throw P(e, "FENNEVIA_FIREFOX_BOOKMARKS_CAPABILITY_MISSING", "firefox-bookmarks-capability", n.snapshot.symbol, n.cause);
		return Object.freeze(t.map((e) => e.snapshot));
	}, T = (t) => {
		S();
		let n = F(e, t, "firefox-bookmarks-handle", "PlacesUtils.bookmarks.guid"), r = x.get(n);
		if (r) return r;
		let i = Object.freeze({ guid: n }), a = v.register(i);
		return y.set(n, i), x.set(n, a), a;
	}, E = (e) => {
		if (typeof e != "string" || !A.test(e)) return !1;
		let t = x.get(e);
		if (!t) return !1;
		x.delete(e), y.delete(e);
		try {
			return v.release(t);
		} catch {
			return !1;
		}
	}, ee = (e) => (S(), v.resolve(e).guid), L = async (e) => {
		if (e.type !== c.bookmarks.TYPE_BOOKMARK) return;
		let t = S(), n = c.favicons, r = t.Services, i = M(r) ? r.io : void 0, a = M(i) ? i.newURI : void 0, o = n?.getFaviconForPage, s = M(e.url) ? e.url.href : void 0;
		if (n && N(o) && M(i) && N(a) && typeof s == "string") try {
			let e = Reflect.apply(a, i, [s]), r = typeof t.devicePixelRatio == "number" && Number.isFinite(t.devicePixelRatio) ? t.devicePixelRatio : 1, c = Math.min(64, Math.max(16, Math.round(16 * r))), l = await Reflect.apply(o, n, [e, c]);
			S();
			let u = M(l) ? l.dataURI : void 0;
			return ne(M(u) ? u.spec : void 0);
		} catch (e) {
			if (_(e)) throw e;
			return;
		}
	}, ae = async (t, n = t.title) => {
		let r = re(e, t, c.bookmarks), i = await L(t);
		return Object.freeze({
			...i === void 0 ? {} : { faviconUrl: i },
			hasChildren: r === "folder" && Number.isSafeInteger(t.childCount) && t.childCount > 0,
			id: T(t.guid),
			kind: r,
			title: te(n)
		});
	}, oe = async (t, n) => {
		S();
		let r;
		try {
			r = await Reflect.apply(c.bookmarks.fetch, c.bookmarks, [t]);
		} catch (t) {
			throw P(e, "FENNEVIA_FIREFOX_BOOKMARK_QUERY_FAILED", n, "PlacesUtils.bookmarks.fetch", t);
		}
		return S(), r === null ? null : I(e, r, c.bookmarks, n, "guid" in t ? t.guid : void 0);
	}, se = (t, r) => {
		h += 1;
		let i = Object.freeze({
			parentIds: Object.freeze([...t]),
			revision: h,
			scope: r,
			type: "changed"
		});
		for (let t of Array.from(g)) try {
			t(i);
		} catch (t) {
			n(P(e, "FENNEVIA_FIREFOX_BOOKMARKS_SUBSCRIBER_FAILED", "firefox-bookmarks-notify", "bookmarks.subscribe", t));
		}
	}, ce = (t) => {
		p = _(t) ? t : P(e, "FENNEVIA_FIREFOX_BOOKMARKS_OBSERVER_FAILED", "firefox-bookmarks-observer", "PlacesUtils.observers.addListener", t), n(p);
	}, le = (t) => {
		if (!(f || p)) try {
			if (!Array.isArray(t)) throw P(e, "FENNEVIA_FIREFOX_BOOKMARKS_EVENT_INVALID", "firefox-bookmarks-observer", "PlacesEventCallback.events");
			if (t.length > 128) {
				se(Object.freeze([]), "all");
				return;
			}
			let n = new Set(), r = [], i = !1;
			for (let a of t) {
				if (!M(a) || typeof a.type != "string" || !k.includes(a.type)) throw P(e, "FENNEVIA_FIREFOX_BOOKMARKS_EVENT_INVALID", "firefox-bookmarks-observer", "PlacesEvent");
				if (a.type === "favicon-changed") {
					i = !0;
					continue;
				}
				if (typeof a.parentGuid != "string" || typeof a.isTagging != "boolean") throw P(e, "FENNEVIA_FIREFOX_BOOKMARKS_EVENT_INVALID", "firefox-bookmarks-observer", "PlacesEvent");
				if (a.isTagging) continue;
				F(e, a.parentGuid, "firefox-bookmarks-observer", "PlacesEvent.parentGuid");
				let t = x.get(a.parentGuid);
				if (t && n.add(t), a.type === "bookmark-moved") {
					let t = F(e, a.oldParentGuid, "firefox-bookmarks-observer", "PlacesBookmarkMoved.oldParentGuid"), r = x.get(t);
					r && n.add(r);
				}
				a.type === "bookmark-removed" && r.push(F(e, a.guid, "firefox-bookmarks-observer", "PlacesBookmarkRemoved.guid"));
			}
			let a = Array.from(n);
			i || a.length > 16 ? se(Object.freeze([]), "all") : a.length > 0 && se(Object.freeze(a), "parents");
			for (let e of r) E(e);
		} catch (e) {
			ce(e);
		}
	}, ue = b(() => {
		m && (m = !1, Reflect.apply(c.observers.removeListener, c.observers, [k, le]));
	}), de = Object.freeze({
		async children(t, n = {}) {
			let r;
			try {
				r = ee(t);
			} catch (e) {
				if (_(e) && e.fenneviaCode === "FENNEVIA_FIREFOX_HANDLE_STALE") return Object.freeze({
					parentId: t,
					status: "stale"
				});
				throw e;
			}
			if (!M(n) || Object.keys(n).some((e) => e !== "limit" && e !== "offset")) throw P(e, "FENNEVIA_FIREFOX_BOOKMARK_QUERY_OPTIONS_INVALID", "firefox-bookmarks-query", "bookmarks.children.options");
			let i = n.limit ?? 32, a = n.offset ?? 0;
			if (!Number.isSafeInteger(i) || i < 1 || i > 32 || !Number.isSafeInteger(a) || a < 0 || a > 1e6) throw P(e, "FENNEVIA_FIREFOX_BOOKMARK_QUERY_OPTIONS_INVALID", "firefox-bookmarks-query", "bookmarks.children.options");
			let o = await oe({ guid: r }, "firefox-bookmarks-query-parent");
			if (!o) return E(r), Object.freeze({
				parentId: t,
				status: "stale"
			});
			if (o.type !== c.bookmarks.TYPE_FOLDER) return Object.freeze({
				parentId: t,
				status: "stale"
			});
			let s = o.childCount, l = s === 0 ? 0 : Math.min(a, Math.floor((s - 1) / i) * i), u = Math.min(s, l + i), d = [];
			for (let e = l; e < u; e += 1) {
				let n = await oe({
					index: e,
					parentGuid: r
				}, "firefox-bookmarks-query-child");
				if (!n || n.parentGuid !== r || n.index !== e) return Object.freeze({
					parentId: t,
					status: "stale"
				});
				d.push(n);
			}
			let f = await Promise.all(d.map((e) => ae(e)));
			return S(), Object.freeze({
				items: Object.freeze(f),
				offset: l,
				parentId: t,
				status: "ok",
				totalCount: s,
				truncated: l + f.length < s
			});
		},
		manage() {
			let t = S().PlacesCommandHook, n = M(t) ? t.showPlacesOrganizer : void 0;
			if (!N(n)) throw P(e, "FENNEVIA_FIREFOX_BOOKMARKS_CAPABILITY_MISSING", "firefox-bookmarks-manage", "window.PlacesCommandHook.showPlacesOrganizer");
			try {
				Reflect.apply(n, t, ["UnfiledBookmarks"]);
			} catch (t) {
				throw P(e, "FENNEVIA_FIREFOX_BOOKMARKS_MANAGE_FAILED", "firefox-bookmarks-manage", "window.PlacesCommandHook.showPlacesOrganizer", t);
			}
			return !0;
		},
		async open(t, n = "current") {
			if (n !== "current" && n !== "new-tab") throw P(e, "FENNEVIA_FIREFOX_BOOKMARK_DISPOSITION_INVALID", "firefox-bookmarks-open", "bookmarks.open.disposition");
			let r;
			try {
				r = ee(t);
			} catch (e) {
				if (_(e) && e.fenneviaCode === "FENNEVIA_FIREFOX_HANDLE_STALE") return Object.freeze({
					reason: "stale",
					status: "rejected"
				});
				throw e;
			}
			let i = await oe({ guid: r }, "firefox-bookmarks-open-fetch");
			if (!i) return E(r), Object.freeze({
				reason: "stale",
				status: "rejected"
			});
			if (i.type !== c.bookmarks.TYPE_BOOKMARK) return Object.freeze({
				reason: "not-bookmark",
				status: "rejected"
			});
			let a = ie(i.url);
			if (!a || j.has(a)) return Object.freeze({
				reason: "unsupported-scheme",
				status: "rejected"
			});
			let o;
			try {
				o = await Reflect.apply(l.promiseNodeLikeFromFetchInfo, l, [i]);
				let t = S(), r = M(t.gBrowser) ? t.gBrowser : void 0, a = n === "new-tab" ? r?.selectedTab : void 0;
				Reflect.apply(l.openNodeIn, l, [
					o,
					n === "new-tab" ? "tab" : "current",
					{ ownerWindow: t },
					e.snapshot().windowKind === "private"
				]), a !== void 0 && r && r.selectedTab !== a && Reflect.set(r, "selectedTab", a);
			} catch (t) {
				throw P(e, "FENNEVIA_FIREFOX_BOOKMARK_OPEN_FAILED", "firefox-bookmarks-open", "PlacesUIUtils.openNodeIn", t);
			}
			return Object.freeze({ status: "opened" });
		},
		async roots() {
			S();
			let t = c.bookmarks.userContentRoots, n = [];
			for (let r of t) {
				let t = await oe({ guid: r }, "firefox-bookmarks-query-roots");
				if (!t || t.type !== c.bookmarks.TYPE_FOLDER) throw P(e, "FENNEVIA_FIREFOX_BOOKMARK_ROOT_INVALID", "firefox-bookmarks-query-roots", "PlacesUtils.bookmarks.userContentRoots");
				let i;
				try {
					i = Reflect.apply(c.bookmarks.getLocalizedTitle, c.bookmarks, [t]);
				} catch (t) {
					throw P(e, "FENNEVIA_FIREFOX_BOOKMARK_ROOT_TITLE_FAILED", "firefox-bookmarks-query-roots", "PlacesUtils.bookmarks.getLocalizedTitle", t);
				}
				if (typeof i != "string") throw P(e, "FENNEVIA_FIREFOX_BOOKMARK_ROOT_TITLE_INVALID", "firefox-bookmarks-query-roots", "PlacesUtils.bookmarks.getLocalizedTitle");
				n.push(await ae(t, i));
			}
			return Object.freeze(n);
		},
		subscribe(t) {
			if (S(), typeof t != "function") throw P(e, "FENNEVIA_FIREFOX_BOOKMARKS_LISTENER_INVALID", "firefox-bookmarks-subscribe", "bookmarks.subscribe");
			return g.add(t), b(() => {
				g.delete(t);
			});
		}
	});
	try {
		e.assertRequiredCapabilities(), w(), Reflect.apply(c.observers.addListener, c.observers, [k, le]), m = !0;
	} catch (t) {
		f = !0, d = null;
		let r;
		try {
			ue();
		} catch (e) {
			r = e;
		}
		try {
			v.dispose();
		} catch (e) {
			r ??= e;
		}
		throw r !== void 0 && n(P(e, "FENNEVIA_FIREFOX_BOOKMARKS_DISPOSE_FAILED", "firefox-bookmarks-dispose", "PlacesUtils.observers.removeListener", r)), t;
	}
	return Object.freeze({
		assertRequiredCapabilities: w,
		bookmarks: de,
		dispose() {
			if (f) return !1;
			f = !0, d = null;
			let t;
			try {
				ue();
			} catch (e) {
				t = e;
			}
			g.clear(), y.clear(), x.clear();
			try {
				v.dispose();
			} catch (e) {
				t ??= e;
			}
			if (t !== void 0) throw P(e, "FENNEVIA_FIREFOX_BOOKMARKS_DISPOSE_FAILED", "firefox-bookmarks-dispose", "PlacesUtils.observers.removeListener", t);
			return !0;
		},
		snapshot() {
			return Object.freeze({
				disposed: f,
				failed: p !== null,
				handleCount: x.size,
				observerRegistered: m,
				revision: h,
				subscriberCount: g.size
			});
		}
	});
}
// src/app/browser-tools-state.ts
var ae = Object.freeze([
	"site-information",
	"protections",
	"site-permissions",
	"downloads",
	"extensions",
	"translate",
	"application-menu",
	"settings",
	"customize",
	"native-toolbar"
]), oe = Object.freeze([
	"site-information",
	"protections",
	"site-permissions",
	"downloads",
	"extensions",
	"translate",
	"application-menu"
]), se = new Set(ae), ce = new Set(oe);
function le(e) {
	return typeof e == "string" && se.has(e);
}
function ue(e) {
	return typeof e == "string" && ce.has(e);
}
// src/firefox/browser-tools/support.ts
var de = Object.freeze({ capture: !0 }), fe = Object.freeze([
	"appMenu-popup",
	"downloadsPanel",
	"identity-popup",
	"permission-popup",
	"protections-popup",
	"trustpanel-popup",
	"unified-extensions-panel",
	"full-page-translations-panel"
]), pe = new Set(fe), me = Object.freeze({
	"application-menu": Object.freeze(["appMenu-popup"]),
	downloads: Object.freeze(["downloadsPanel"]),
	extensions: Object.freeze(["unified-extensions-panel"]),
	translate: Object.freeze(["full-page-translations-panel"]),
	protections: Object.freeze(["trustpanel-popup", "protections-popup"]),
	"site-information": Object.freeze(["trustpanel-popup", "identity-popup"]),
	"site-permissions": Object.freeze(["permission-popup"])
}), he = "bottomcenter topright", ge = Object.freeze({
	"application-menu": he,
	downloads: "after_start",
	extensions: "after_end",
	translate: "after_end",
	protections: "end_before",
	"site-information": "end_before",
	"site-permissions": "after_end"
}), _e = (e) => e === he, R = (e) => typeof e == "object" && !!e, z = (e) => typeof e == "function", ve = (e) => {
	let t = e.PanelMultiView;
	if (typeof t == "function") {
		let e = t;
		return z(e.openPopup) ? e : null;
	}
	return R(t) && z(t.openPopup) ? t : null;
}, ye = (e) => R(e) && z(e.addEventListener) && z(e.removeEventListener), be = (e) => R(e) && z(e.click) && z(e.focus), xe = (e) => R(e) && z(e.hidePopup) && z(e.moveToAnchor) && z(e.openPopup), Se = (e) => typeof e == "number" && Number.isFinite(e) ? e : void 0, Ce = (e) => {
	try {
		let t = Reflect.apply(e.getBoundingClientRect, e, []);
		if (!R(t)) return null;
		let n = Se(t.left) ?? Se(t.x), r = Se(t.top) ?? Se(t.y), i = Se(t.width), a = Se(t.height);
		return n === void 0 || r === void 0 || i === void 0 || a === void 0 ? null : Object.freeze({
			height: Math.max(1, Math.round(a)),
			width: Math.max(1, Math.round(i)),
			x: Math.round(n),
			y: Math.round(r)
		});
	} catch {
		return null;
	}
}, we = (e) => {
	let t = Se(e.mozInnerScreenX) ?? 0, n = Se(e.mozInnerScreenY) ?? 0;
	return Object.freeze({
		x: Math.round(t),
		y: Math.round(n)
	});
}, Te = (e) => {
	let t = Se(e.innerWidth), n = Se(e.innerHeight);
	return t === void 0 || n === void 0 || t <= 0 || n <= 0 ? null : Object.freeze({
		height: Math.max(1, Math.round(n)),
		width: Math.max(1, Math.round(t))
	});
}, Ee = (e, t) => {
	let n = e.document;
	if (R(n) && z(n.getElementById)) return Reflect.apply(n.getElementById, n, [t]);
}, De = (e) => R(e) ? e.panel : void 0, B = (e) => Object.freeze(e), Oe = Object.freeze([
	B({
		isAvailable: (e) => be(e) && z(e.checkVisibility),
		name: "browser-tools.trust-anchor",
		read: (e) => Ee(e, "trust-icon-container"),
		symbol: "document.trust-icon-container.click.focus.checkVisibility"
	}),
	B({
		isAvailable: be,
		name: "browser-tools.identity-anchor",
		read: (e) => Ee(e, "identity-icon-box"),
		symbol: "document.identity-icon-box.click.focus"
	}),
	B({
		isAvailable: be,
		name: "browser-tools.protections-anchor",
		read: (e) => Ee(e, "tracking-protection-icon-container"),
		symbol: "document.tracking-protection-icon-container.click.focus"
	}),
	B({
		isAvailable: be,
		name: "browser-tools.permissions-anchor",
		read: (e) => Ee(e, "identity-permission-box"),
		symbol: "document.identity-permission-box.click.focus"
	}),
	B({
		isAvailable: z,
		name: "browser-tools.unified-extensions",
		read: (e) => R(e.gUnifiedExtensions) ? e.gUnifiedExtensions.togglePanel : void 0,
		symbol: "window.gUnifiedExtensions.togglePanel"
	}),
	B({
		isAvailable: z,
		name: "browser-tools.full-page-translations",
		read: (e) => R(e.FullPageTranslationsPanel) ? e.FullPageTranslationsPanel.open : void 0,
		requirement: "optional",
		symbol: "window.FullPageTranslationsPanel.open"
	}),
	B({
		isAvailable: z,
		name: "browser-tools.application-menu",
		read: (e) => R(e.PanelUI) ? e.PanelUI.show : void 0,
		symbol: "window.PanelUI.show"
	}),
	B({
		isAvailable: z,
		name: "browser-tools.application-menu-ready",
		read: (e) => R(e.PanelUI) ? e.PanelUI.ensureReady : void 0,
		symbol: "window.PanelUI.ensureReady"
	}),
	B({
		isAvailable: z,
		name: "browser-tools.settings",
		read: (e) => e.openPreferences,
		symbol: "window.openPreferences"
	}),
	B({
		isAvailable: z,
		name: "browser-tools.customize",
		read: (e) => R(e.gCustomizeMode) ? e.gCustomizeMode.enter : void 0,
		symbol: "window.gCustomizeMode.enter"
	}),
	B({
		isAvailable: (e) => R(e) && z(e.focus),
		name: "browser-tools.native-toolbar-focus",
		read: (e) => Ee(e, "back-button"),
		symbol: "document.back-button.focus"
	}),
	B({
		isAvailable: be,
		name: "browser-tools.extensions-anchor",
		read: (e) => Ee(e, "unified-extensions-button"),
		symbol: "document.unified-extensions-button.click.focus"
	}),
	B({
		isAvailable: be,
		name: "browser-tools.application-menu-anchor",
		read: (e) => Ee(e, "PanelUI-menu-button"),
		symbol: "document.PanelUI-menu-button.click.focus"
	}),
	B({
		isAvailable: z,
		name: "browser-tools.trust-panel",
		read: (e) => R(e.gTrustPanelHandler) ? e.gTrustPanelHandler.showPopup : void 0,
		symbol: "window.gTrustPanelHandler.showPopup"
	}),
	B({
		isAvailable: z,
		name: "browser-tools.permission-set-anchor",
		read: (e) => R(e.gPermissionPanel) ? e.gPermissionPanel.setAnchor : void 0,
		symbol: "window.gPermissionPanel.setAnchor"
	}),
	B({
		isAvailable: z,
		name: "browser-tools.permission-open-popup",
		read: (e) => R(e.gPermissionPanel) ? e.gPermissionPanel.openPopup : void 0,
		symbol: "window.gPermissionPanel.openPopup"
	}),
	B({
		isAvailable: z,
		name: "browser-tools.downloads-initialize",
		read: (e) => R(e.DownloadsPanel) ? e.DownloadsPanel.initialize : void 0,
		symbol: "window.DownloadsPanel.initialize"
	}),
	B({
		isAvailable: xe,
		name: "browser-tools.downloads-panel",
		read: (e) => {
			let t = Ee(e, "downloadsPanel");
			return xe(t) ? t : De(e.DownloadsPanel);
		},
		symbol: "document.downloadsPanel.openPopup.moveToAnchor.hidePopup"
	}),
	B({
		isAvailable: xe,
		name: "browser-tools.application-menu-panel",
		read: (e) => {
			let t = Ee(e, "appMenu-popup");
			return xe(t) ? t : De(e.PanelUI);
		},
		symbol: "document.appMenu-popup.openPopup.moveToAnchor.hidePopup"
	}),
	B({
		isAvailable: xe,
		name: "browser-tools.extensions-panel",
		read: (e) => {
			let t = Ee(e, "unified-extensions-panel");
			return xe(t) ? t : De(e.gUnifiedExtensions);
		},
		symbol: "document.unified-extensions-panel.openPopup.moveToAnchor.hidePopup"
	}),
	B({
		isAvailable: ye,
		name: "browser-tools.document-events",
		read: (e) => e.document,
		symbol: "document.addEventListener.removeEventListener"
	})
]), ke = (e) => Object.freeze(Oe.map((t) => {
	let n = !1, r;
	try {
		n = t.isAvailable(t.read(e));
	} catch (e) {
		r = e;
	}
	return Object.freeze({
		...r === void 0 ? {} : { cause: r },
		snapshot: Object.freeze({
			available: n,
			name: t.name,
			requirement: t.requirement ?? "required",
			symbol: t.symbol
		})
	});
})), Ae = (e) => {
	let t = e.snapshot();
	return Object.freeze({
		buildId: t.buildId,
		firefoxVersion: t.firefoxVersion,
		windowKind: t.windowKind
	});
}, V = (e, t, n, r, i) => new g({
	cause: i,
	code: t,
	context: Ae(e),
	phase: n,
	symbol: r
}), je = (e) => {
	let t = (t) => e.some((e) => e.snapshot.name === t && e.snapshot.available);
	return Object.freeze({
		applicationMenu: t("browser-tools.application-menu"),
		customize: t("browser-tools.customize"),
		downloads: t("browser-tools.downloads-initialize") && t("browser-tools.downloads-panel"),
		extensions: t("browser-tools.unified-extensions"),
		nativeToolbar: t("browser-tools.native-toolbar-focus"),
		protections: t("browser-tools.trust-panel") && t("browser-tools.protections-anchor"),
		settings: t("browser-tools.settings"),
		siteInformation: t("browser-tools.trust-panel") && t("browser-tools.identity-anchor"),
		sitePermissions: t("browser-tools.permission-open-popup"),
		translate: t("browser-tools.full-page-translations")
	});
}, Me = (e) => {
	let t = e.state;
	if (t === "open" || t === "showing") return !0;
	let n = e.getAttribute;
	if (!z(n)) return !1;
	let r = Reflect.apply(n, e, ["state"]);
	return r === "open" || r === "showing";
}, Ne = (e) => R(e) ? R(e.originalTarget) ? e.originalTarget : R(e.target) ? e.target : null : null, Pe = (e, t, n) => Math.min(Math.max(e, t), n), Fe = (e, t, n, r) => {
	let i = e, a = e + t - n, o = Math.max(0, r - n), s = i >= 0 && i <= o, c = a >= 0 && a <= o;
	return s && c ? e + t / 2 <= r / 2 ? i : a : s ? i : c ? a : Pe(e + t / 2 - n / 2, 0, o);
}, Ie = (e, t, n, r, i) => {
	let a = e + t, o = e - n, s = Math.max(0, r - n), c = a >= 0 && a <= s, l = o >= 0 && o <= s;
	if (i === !0 && c) return a;
	if (i === !1 && l) return o;
	if (c) return a;
	if (l) return o;
	let u = Math.max(0, r - a), d = Math.max(0, e);
	return u === d && i !== void 0 ? i ? a : o : u >= d ? a : o;
};
function Le({ direction: e = "auto", hostRect: t, popupSize: n, viewportSize: r }) {
	if (![
		t.height,
		t.width,
		t.x,
		t.y,
		n.height,
		n.width,
		r.height,
		r.width
	].every((e) => Number.isFinite(e)) || t.height <= 0 || t.width <= 0 || n.height <= 0 || n.width <= 0 || r.height <= 0 || r.width <= 0 || ![
		"auto",
		"down",
		"left",
		"right",
		"up"
	].includes(e)) return null;
	let i = e === "left" || e === "right";
	return Object.freeze({
		x: Math.round(i ? Ie(t.x, t.width, n.width, r.width, e === "right") : Fe(t.x, t.width, n.width, r.width)),
		y: Math.round(i ? Fe(t.y, t.height, n.height, r.height) : Ie(t.y, t.height, n.height, r.height, e === "auto" ? void 0 : e === "down"))
	});
}
// src/firefox/browser-tools/panel-placement.ts
var Re = Object.freeze([
	Object.freeze([
		"top",
		"down",
		"after_start",
		"after_end"
	]),
	Object.freeze([
		"left",
		"right",
		"end_before",
		"end_after"
	]),
	Object.freeze([
		"right",
		"left",
		"start_before",
		"start_after"
	]),
	Object.freeze([
		"bottom",
		"up",
		"before_start",
		"before_end"
	])
]);
function ze({ boundary: e, requireWindow: t }) {
	let n = (e) => {
		let t = e.closest;
		if (!z(t)) return null;
		for (let n of Re) {
			let [r] = n;
			try {
				if (Reflect.apply(t, e, [`[data-fennevia-edge="${r}"]`]) != null) return n;
			} catch {
				return null;
			}
		}
		return null;
	}, r = (e) => n(e)?.[1] ?? "auto", i = (e, r) => {
		let i = e.closest;
		if (z(i)) try {
			if (Reflect.apply(i, e, ["[data-fennevia-address-popup]"]) != null) return "after_end";
		} catch {
			return r;
		}
		let a = n(e);
		if (!a) return r;
		let o = Ce(e), s = Te(t());
		if (!o || !s) return a[2];
		let c = a[0] === "top" || a[0] === "bottom";
		return (c ? o.x + o.width / 2 : o.y + o.height / 2) <= (c ? s.width : s.height) / 2 ? a[2] : a[3];
	}, a = (e) => {
		let n = t();
		for (let t of e) {
			let e = Ee(n, t);
			if (xe(e) && Me(e)) return e;
		}
		return null;
	}, o = (t, n) => {
		try {
			Reflect.apply(t.hidePopup, t, []);
		} catch (t) {
			throw V(e, "FENNEVIA_FIREFOX_BROWSER_TOOLS_ACTION_FAILED", "firefox-browser-tools-action", n, t);
		}
	}, s = (t, n, r, i) => {
		try {
			Reflect.apply(t.openPopup, t, [
				n,
				r,
				0,
				0
			]);
		} catch (t) {
			throw V(e, "FENNEVIA_FIREFOX_BROWSER_TOOLS_ACTION_FAILED", "firefox-browser-tools-action", i, t);
		}
	}, c = (t, n, r, i) => {
		try {
			Reflect.apply(t.moveToAnchor, t, [
				n,
				r,
				0,
				0
			]);
		} catch (t) {
			throw V(e, "FENNEVIA_FIREFOX_BROWSER_TOOLS_ACTION_FAILED", "firefox-browser-tools-action", i, t);
		}
	}, l = (e, n, a, o) => {
		let s = t(), l = Ce(n), u = Te(s), d = we(s), f = e.moveTo, p = e.getOuterScreenRect;
		if (l && u && z(f) && z(p)) try {
			let t = Reflect.apply(p, e, []);
			if (!R(t)) throw TypeError("native popup outer rectangle unavailable");
			let i = Se(t.width), a = Se(t.height);
			if (i === void 0 || a === void 0) throw TypeError("native popup dimensions unavailable");
			let o = Le({
				direction: r(n),
				hostRect: l,
				popupSize: {
					height: a,
					width: i
				},
				viewportSize: u
			});
			if (!o) throw TypeError("native popup geometry invalid");
			Reflect.apply(f, e, [d.x + o.x, d.y + o.y]);
			return;
		} catch {}
		c(e, n, i(n, a), o);
	}, u = (e) => {
		let n = t();
		for (let t of fe) {
			if (e.has(t)) continue;
			let r = Ee(n, t);
			xe(r) && Me(r) && o(r, `document.${t}.hidePopup`);
		}
	}, d = (e, t) => i(e, ge[t]), f = (e) => {
		let n = t();
		for (let t of me[e]) {
			let e = Ee(n, t);
			if (xe(e)) return e;
		}
		return a(me[e]);
	}, p = (t) => {
		let n = f(t);
		if (!n) throw V(e, "FENNEVIA_FIREFOX_BROWSER_TOOLS_CAPABILITY_MISSING", "firefox-browser-tools-action", `document.${me[t][0]}.openPopup.moveToAnchor.hidePopup`);
		return n;
	}, m = async (n, r, i, a) => {
		let o = t(), c = ve(o), u = Ce(r), d = we(o), f, p = () => Me(n), m = async (e) => {
			try {
				await e();
			} catch (e) {
				return f = e, p();
			}
			return p();
		}, h = () => {
			if (_e(i)) try {
				l(n, r, i, `${a}.moveTo`);
			} catch {}
		}, g = c && z(c.openPopup) ? c.openPopup : void 0, v = async (e, t) => !c || !g ? !1 : m(() => Reflect.apply(g, c, [
			n,
			e,
			t
		])), y = () => v(r, Object.freeze({ position: i })), b = () => v(r, i), x = () => u ? v(null, Object.freeze({
			x: u.x,
			y: u.y + u.height
		})) : Promise.resolve(!1), S = () => m(() => {
			s(n, r, i, `${a}.openPopup`);
		}), C = () => {
			let e = n.openPopupAtScreenRect;
			return !u || !z(e) ? Promise.resolve(!1) : m(() => Reflect.apply(e, n, [
				i,
				d.x + u.x,
				d.y + u.y,
				u.width,
				u.height,
				!1,
				!1
			]));
		}, w = () => {
			let e = n.openPopupAtScreen;
			return !u || !z(e) ? Promise.resolve(!1) : m(() => Reflect.apply(e, n, [
				d.x + u.x,
				d.y + u.y + u.height,
				!1
			]));
		}, T = (() => {
			let e = n.querySelector;
			if (!z(e)) return !1;
			try {
				return Reflect.apply(e, n, ["panelmultiview"]) != null;
			} catch {
				return !1;
			}
		})(), E = g && (T || _e(i)) ? _e(i) ? [
			async () => {
				let e = n.openPopupAtScreenRect, t = n.openPopup;
				if (!u || !g || !z(e) || !z(t)) return !1;
				let a = () => Reflect.apply(e, n, [
					i,
					d.x + u.x,
					d.y + u.y,
					u.width,
					u.height,
					!1,
					!1
				]);
				try {
					n.openPopup = a;
				} catch {
					return !1;
				}
				try {
					return await v(r, Object.freeze({ position: i }));
				} finally {
					try {
						n.openPopup = t;
					} catch {}
				}
			},
			x,
			y,
			b
		] : [
			y,
			b,
			x
		] : _e(i) ? [
			x,
			C,
			y,
			b,
			S,
			w
		] : [
			y,
			b,
			x,
			S,
			C,
			w
		];
		for (let e of E) {
			if (await e()) {
				h();
				return;
			}
			await Promise.resolve();
		}
		if (p()) h();
		else throw _(f) ? f : V(e, "FENNEVIA_FIREFOX_BROWSER_TOOLS_ACTION_FAILED", "firefox-browser-tools-action", `${a}.openPopup`, f);
	};
	return Object.freeze({
		findOpenPanel: a,
		hideOtherPanels: u,
		hidePanel: o,
		moveToAnchor: c,
		openOrMovePanel: async (e, t, n) => {
			let r = p(e), i = typeof r.id == "string" && r.id ? r.id : me[e][0];
			return Me(r) ? (r.anchorNode === t || l(r, t, n, `document.${i}.moveToAnchor`), r) : (await m(r, t, n, `document.${i}`), r);
		},
		placePanelBesideHost: l,
		requireActionPanel: p,
		resolveActionPanel: f,
		resolvePopupPosition: d
	});
}
// src/firefox/browser-tools/extension-menu.ts
var Be = ":is(#unified-extensions-area, #overflowed-extensions-list) .unified-extensions-item-action-button.webextension-browser-action", Ve = 1e4;
function He(e, t, n, r, i) {
	let { setTimeout: a, clearTimeout: o } = t;
	if (!ye(n) || n.anchorNode !== r || !z(a) || !z(o)) return;
	let s = !1, c = !1, l, u, d = e.subscribe(n, "command", (e) => {
		if (s || u || l || !R(e) || e.isTrusted !== !0) return;
		let d = e.target, f = t.PanelUI, p = Ee(t, "unified-extensions-button");
		if (!R(d) || d.ownerDocument !== t.document || d.isConnected !== !0 || r.isConnected === !1 || n.anchorNode !== r || d.disabled === !0 || !z(d.matches) || !d.matches(Be) || !R(p) || !R(f) || !z(f.showSubView)) return;
		let m = f.showSubView, h = Object.hasOwn(f, "showSubView"), g = e, _, v = () => {
			g = null, f.showSubView === b && (h ? f.showSubView = m : delete f.showSubView), _ !== void 0 && (o.call(t, _), _ = void 0);
		}, y = () => {
			u === y && (v(), c = !1, u = void 0, s && !l && i());
		}, b = (...e) => {
			if (!g || e[1] !== p || e[2] !== g) return Reflect.apply(m, f, e);
			v(), c = !0, e[1] = r;
			try {
				_ = a.call(t, y, Ve);
				let n = Reflect.apply(m, f, e);
				return Promise.resolve(n).then((e) => (r.open !== !0 && y(), e), (e) => {
					throw y(), e;
				});
			} catch (e) {
				throw y(), e;
			}
		};
		u = y;
		try {
			if (!Reflect.set(f, "showSubView", b)) return y();
			_ = a.call(t, y, 0);
		} catch (e) {
			throw y(), e;
		}
	}, de);
	return {
		listHidden() {
			d(), s = !0, !u && !l && i();
		},
		onView(e, t) {
			t === "popupshown" && c && u && e.anchorNode === r && xe(e) ? (l = e, u()) : t === "popuphidden" && e === l && (l = void 0, s && i());
		},
		dispose() {
			d(), u?.(), l && l.hidePopup();
		}
	};
}
// src/firefox/browser-tools/popup-actions.ts
var Ue = 1e4;
function We({ beginHandoff: e, boundary: t, closeOpenPanel: n, invokeMethod: r, panelPlacement: i, resolveTranslationTriggerEvent: a, waitForPanelShown: o }) {
	let s = async (e, n, a) => {
		if (!R(n.gTrustPanelHandler)) throw V(t, "FENNEVIA_FIREFOX_BROWSER_TOOLS_CAPABILITY_MISSING", "firefox-browser-tools-action", "window.gTrustPanelHandler.showPopup");
		let o = ve(n), s = o?.openPopup, c = new Set(me[e]), l = null;
		if (o && z(s)) {
			l = (e, ...t) => {
				if (R(e) && typeof e.id == "string" && c.has(e.id)) {
					let n = R(t[1]) ? Object.freeze({
						...t[1],
						position: a.position
					}) : Object.freeze({ position: a.position });
					return Reflect.apply(s, o, [
						e,
						a.host,
						n
					]);
				}
				return Reflect.apply(s, o, [e, ...t]);
			};
			try {
				o.openPopup = l;
			} catch {
				l = null;
			}
		}
		try {
			await r(n.gTrustPanelHandler, "showPopup", "window.gTrustPanelHandler.showPopup");
		} catch {} finally {
			if (o && s && l && o.openPopup === l) try {
				o.openPopup = s;
			} catch {}
		}
		let u = i.findOpenPanel(me[e]);
		return u && u.anchorNode !== a.host ? (i.placePanelBesideHost(u, a.host, a.position, `document.${u.id ?? a.panelId}.moveToAnchor`), !0) : (await i.openOrMovePanel(e, a.host, a.position), !0);
	}, c = async (e, n) => {
		if (!R(e.gPermissionPanel)) throw V(t, "FENNEVIA_FIREFOX_BROWSER_TOOLS_CAPABILITY_MISSING", "firefox-browser-tools-action", "window.gPermissionPanel.setAnchor");
		let a = e.gPermissionPanel.setAnchor;
		if (!z(a)) throw V(t, "FENNEVIA_FIREFOX_BROWSER_TOOLS_CAPABILITY_MISSING", "firefox-browser-tools-action", "window.gPermissionPanel.setAnchor");
		try {
			Reflect.apply(a, e.gPermissionPanel, [n.host, n.position]);
		} catch (e) {
			throw V(t, "FENNEVIA_FIREFOX_BROWSER_TOOLS_ACTION_FAILED", "firefox-browser-tools-action", "window.gPermissionPanel.setAnchor", e);
		}
		try {
			await r(e.gPermissionPanel, "openPopup", "window.gPermissionPanel.openPopup", [Object.freeze({})]);
		} catch {}
		let o = i.findOpenPanel(["permission-popup"]);
		return o && o.anchorNode !== n.host ? (i.placePanelBesideHost(o, n.host, n.position, "document.permission-popup.moveToAnchor"), !0) : (await i.openOrMovePanel("site-permissions", n.host, n.position), !0);
	}, l = async (e, n) => {
		if (!R(e.DownloadsPanel)) throw V(t, "FENNEVIA_FIREFOX_BROWSER_TOOLS_CAPABILITY_MISSING", "firefox-browser-tools-action", "window.DownloadsPanel.initialize");
		return await r(e.DownloadsPanel, "initialize", "window.DownloadsPanel.initialize"), await i.openOrMovePanel("downloads", n.host, n.position), !0;
	}, u = async (e, a) => {
		let o = i.requireActionPanel("extensions");
		if (Me(o)) return n("extensions", o, "document.unified-extensions-panel.hidePopup"), !0;
		if (!R(e.gUnifiedExtensions)) throw V(t, "FENNEVIA_FIREFOX_BROWSER_TOOLS_CAPABILITY_MISSING", "firefox-browser-tools-action", "window.gUnifiedExtensions.togglePanel");
		let s = ve(e), c = s && z(s.openPopup) ? s.openPopup : void 0;
		if (s && c) try {
			s.openPopup = (e, ...t) => {
				if (!(R(e) && e.id === "unified-extensions-panel")) return Reflect.apply(c, s, [e, ...t]);
			};
		} catch {}
		try {
			await r(e.gUnifiedExtensions, "togglePanel", "window.gUnifiedExtensions.togglePanel");
		} catch {} finally {
			if (s && c) try {
				s.openPopup = c;
			} catch {}
		}
		return await i.openOrMovePanel("extensions", a.host, a.position), !0;
	}, d = async (e, n, s) => {
		let c = e.FullPageTranslationsPanel;
		if (!R(c) || !z(c.open)) throw V(t, "FENNEVIA_FIREFOX_BROWSER_TOOLS_CAPABILITY_MISSING", "firefox-browser-tools-action", "window.FullPageTranslationsPanel.open");
		let l = ve(e), u = l?.openPopup, d = null;
		if (l && z(u)) {
			d = (e, ...t) => {
				if (R(e) && e.id === "full-page-translations-panel") {
					let r = R(t[1]) ? Object.freeze({
						...t[1],
						position: n.position
					}) : Object.freeze({ position: n.position });
					return Reflect.apply(u, l, [
						e,
						n.host,
						r
					]);
				}
				return Reflect.apply(u, l, [e, ...t]);
			};
			try {
				l.openPopup = d;
			} catch {
				d = null;
			}
		}
		let f;
		try {
			await r(c, "open", "window.FullPageTranslationsPanel.open", [a(s, n.host)]), f = await o(n.panelId, Ue);
		} finally {
			if (l && u && d && l.openPopup === d) try {
				l.openPopup = u;
			} catch {}
		}
		if (!f) throw V(t, "FENNEVIA_FIREFOX_BROWSER_TOOLS_ACTION_FAILED", "firefox-browser-tools-action", "document.full-page-translations-panel.popupshown");
		let p = i.resolveActionPanel("translate");
		if (!p || !Me(p)) throw V(t, "FENNEVIA_FIREFOX_BROWSER_TOOLS_ACTION_FAILED", "firefox-browser-tools-action", "document.full-page-translations-panel.openPopup");
		return p.anchorNode !== n.host && i.placePanelBesideHost(p, n.host, n.position, "document.full-page-translations-panel.moveToAnchor"), !0;
	}, f = async (a, s) => {
		let c = i.requireActionPanel("application-menu");
		if (Me(c)) return n("application-menu", c, "document.appMenu-popup.hidePopup"), !0;
		if (!R(a.PanelUI)) throw V(t, "FENNEVIA_FIREFOX_BROWSER_TOOLS_CAPABILITY_MISSING", "firefox-browser-tools-action", "window.PanelUI.ensureReady");
		await r(a.PanelUI, "ensureReady", "window.PanelUI.ensureReady");
		let l = a.PanelUI._ensureShortcutsShown;
		if (z(l)) try {
			Reflect.apply(l, a.PanelUI, []);
		} catch {}
		try {
			await i.openOrMovePanel("application-menu", s.host, s.position);
		} catch {}
		let u = i.resolveActionPanel("application-menu");
		if (u && Me(u)) return !0;
		if (e("appMenu-popup"), !z(a.PanelUI.show)) throw V(t, "FENNEVIA_FIREFOX_BROWSER_TOOLS_CAPABILITY_MISSING", "firefox-browser-tools-action", "window.PanelUI.show");
		let d = o("appMenu-popup");
		try {
			let e = Reflect.apply(a.PanelUI.show, a.PanelUI, []);
			Promise.resolve(e).catch(() => {});
		} catch (e) {
			throw V(t, "FENNEVIA_FIREFOX_BROWSER_TOOLS_ACTION_FAILED", "firefox-browser-tools-action", "window.PanelUI.show", e);
		}
		await d;
		let f = i.resolveActionPanel("application-menu");
		return f && Me(f) ? (i.placePanelBesideHost(f, s.host, s.position, "document.appMenu-popup.moveTo"), !0) : (await i.openOrMovePanel("application-menu", s.host, s.position), !0);
	};
	return Object.freeze({ invoke: async (e, n, r, i) => {
		switch (e) {
			case "site-information":
			case "protections": return s(e, n, r);
			case "site-permissions": return c(n, r);
			case "downloads": return l(n, r);
			case "extensions": return u(n, r);
			case "translate": return d(n, r, i);
			case "application-menu": return f(n, r);
		}
		throw V(t, "FENNEVIA_FIREFOX_BROWSER_TOOLS_ACTION_INVALID", "firefox-browser-tools-action", "browser-tools.action");
	} });
}
// src/firefox/browser-tools/controller.ts
function Ge({ beginNativePopupHandoff: e, boundary: t, endNativePopupHandoff: n, frame: r, requestNativeUiReveal: i, window: a }) {
	if (t.assertOwnsWindow(a), !R(a) || !R(r) || typeof r.contains != "function" || typeof i != "function" || typeof e != "function" || typeof n != "function") throw V(t, "FENNEVIA_FIREFOX_BROWSER_TOOLS_OPTIONS_INVALID", "firefox-browser-tools-create", "window");
	let o = (e) => Reflect.apply(r.contains, r, [e]) === !0, s = a, c = !1, l = 0, u = null, d, f = () => {
		let e = d;
		d = void 0, e?.dispose();
	}, p = new Set(), m = [], h = new Set(), g = new Set(), _ = () => {
		if (c || !s) throw V(t, "FENNEVIA_FIREFOX_BROWSER_TOOLS_DISPOSED", "firefox-browser-tools-access", "window");
		return s;
	}, v = () => {
		let e = ke(_()), n = e.find((e) => e.snapshot.requirement === "required" && !e.snapshot.available);
		if (n) throw V(t, "FENNEVIA_FIREFOX_BROWSER_TOOLS_CAPABILITY_MISSING", "firefox-browser-tools-capability", n.snapshot.symbol, n.cause);
		return Object.freeze(e.map((e) => e.snapshot));
	}, y = () => {
		let e;
		try {
			e = i() === !0;
		} catch (e) {
			throw V(t, "FENNEVIA_FIREFOX_BROWSER_TOOLS_REVEAL_FAILED", "firefox-browser-tools-reveal", "nativeUi.revealForToolbar", e);
		}
		if (!e) throw V(t, "FENNEVIA_FIREFOX_BROWSER_TOOLS_REVEAL_REJECTED", "firefox-browser-tools-reveal", "nativeUi.revealForToolbar");
	}, b = async (e, n, r, i = []) => {
		let a = e[n];
		if (!z(a)) throw V(t, "FENNEVIA_FIREFOX_BROWSER_TOOLS_CAPABILITY_MISSING", "firefox-browser-tools-action", r);
		try {
			await Reflect.apply(a, e, i);
		} catch (e) {
			throw V(t, "FENNEVIA_FIREFOX_BROWSER_TOOLS_ACTION_FAILED", "firefox-browser-tools-action", r, e);
		}
	}, x = (e) => {
		let n = _();
		if (!R(e) || !z(e.getBoundingClientRect) || e.ownerDocument !== n.document || o(e) !== !0) throw V(t, "FENNEVIA_FIREFOX_BROWSER_TOOLS_HOST_INVALID", "firefox-browser-tools-action", "browser-tools.host");
		return e;
	}, S = (e, t) => {
		if (R(e) && z(e.stopPropagation) && (e.type === "click" || e.type === "keypress")) return e;
		let n = _().MouseEvent;
		if (z(n)) try {
			let e = Reflect.construct(n, ["click", Object.freeze({
				bubbles: !0,
				button: 0
			})]);
			if (R(e) && z(e.stopPropagation)) return e;
		} catch {}
		return Object.freeze({
			button: 0,
			stopPropagation() {},
			target: t,
			type: "click"
		});
	}, C = ze({
		boundary: t,
		requireWindow: _
	}), w = (n) => {
		let r;
		try {
			r = e(n) === !0;
		} catch (e) {
			throw V(t, "FENNEVIA_FIREFOX_BROWSER_TOOLS_HANDOFF_FAILED", "firefox-browser-tools-handoff", "nativeUi.beginPopupHandoff", e);
		}
		if (!r) throw V(t, "FENNEVIA_FIREFOX_BROWSER_TOOLS_HANDOFF_REJECTED", "firefox-browser-tools-handoff", "nativeUi.beginPopupHandoff");
	}, T = (e) => {
		try {
			n(e);
		} catch {}
	}, E = async () => {
		let e = _(), t = e.promiseDocumentFlushed;
		if (z(t)) try {
			await Reflect.apply(t, e, [() => void 0]);
			return;
		} catch {}
		await Promise.resolve();
	}, D = (e, t = 800) => {
		let n = _(), r = Ee(n, e);
		return xe(r) && Me(r) ? Promise.resolve(!0) : new Promise((r) => {
			let i = !1, a = (e) => {
				i || (i = !0, r(e));
			}, o = {
				panelId: e,
				resolve: a,
				timeoutHandle: void 0
			}, s = n.setTimeout;
			z(s) ? o.timeoutHandle = Reflect.apply(s, n, [() => {
				g.delete(o);
				let t = Ee(n, e);
				a(xe(t) && Me(t));
			}, t]) : queueMicrotask(() => {
				g.delete(o);
				let t = Ee(n, e);
				a(xe(t) && Me(t));
			}), g.add(o);
		});
	}, O = (e, t) => {
		let n = s;
		for (let r of Array.from(g)) if (r.panelId === e) {
			if (g.delete(r), n && z(n.clearTimeout)) try {
				Reflect.apply(n.clearTimeout, n, [r.timeoutHandle]);
			} catch {}
			r.resolve(t);
		}
	}, k = async (e, t) => {
		let n = x(t);
		f();
		let r = me[e][0], i = C.resolvePopupPosition(n, e);
		C.hideOtherPanels(new Set(me[e])), await E();
		for (let t of me[e]) w(t);
		return u = Object.freeze({
			host: n,
			panelId: r,
			position: i
		}), u;
	}, A = () => {
		let e = s;
		if (!e || !R(e.gPermissionPanel)) return;
		let t = e.gPermissionPanel.setAnchor;
		if (z(t)) try {
			Reflect.apply(t, e.gPermissionPanel, [null, "bottomleft topleft"]);
		} catch {}
	}, j = (e) => {
		let t = Object.freeze({
			open: e,
			type: "native-popup"
		});
		for (let e of Array.from(h)) e(t);
	}, M = (e) => {
		if (c) return;
		let n = Ne(e), r = typeof n?.id == "string" ? n.id : typeof n?.getAttribute == "function" ? n.getAttribute("id") : void 0, i = R(e) ? e.type : void 0;
		if (r === "customizationui-widget-panel" && n) d?.onView(n, i);
		else if (typeof r == "string" && pe.has(r)) {
			if (i === "popupshown") {
				O(r, !0);
				for (let e of fe) e !== r && T(e);
				if (u && xe(n) && n.anchorNode !== u.host) try {
					C.placePanelBesideHost(n, u.host, u.position, `document.${r}.moveToAnchor`);
				} catch {}
				if (r === "unified-extensions-panel" && u?.panelId === r && xe(n) && !d) {
					let e = He(t, _(), n, u.host, () => {
						d === e && (d = void 0, j(!1));
					});
					d = e;
				}
				j(!0);
			} else if (i === "popuphidden") {
				if (p.has(r)) return;
				if (u = null, r === "permission-popup" && A(), T(r), r === "unified-extensions-panel" && d) {
					d.listHidden();
					return;
				}
				j(!1);
			}
		}
	}, N = We({
		beginHandoff: w,
		boundary: t,
		closeOpenPanel: (e, t, n) => {
			C.hidePanel(t, n), u = null;
			for (let t of me[e]) T(t);
			j(!1);
		},
		invokeMethod: b,
		panelPlacement: C,
		resolveTranslationTriggerEvent: S,
		waitForPanelShown: D
	}), ee = async (e, t, n) => {
		let r = _(), i = await k(e, t);
		for (let t of me[e]) p.add(t);
		try {
			return await N.invoke(e, r, i, n);
		} finally {
			for (let t of me[e]) p.delete(t);
		}
	}, P = Object.freeze({
		invoke: async (e, n, r) => {
			if (!le(e)) throw V(t, "FENNEVIA_FIREFOX_BROWSER_TOOLS_ACTION_INVALID", "firefox-browser-tools-action", "browser-tools.action");
			let i = _();
			l += 1;
			try {
				if (ue(e)) return await ee(e, n, r);
				switch (e) {
					case "settings": return await b(i, "openPreferences", "window.openPreferences"), !0;
					case "customize":
						if (!R(i.gCustomizeMode)) throw V(t, "FENNEVIA_FIREFOX_BROWSER_TOOLS_CAPABILITY_MISSING", "firefox-browser-tools-action", "window.gCustomizeMode.enter");
						return await b(i.gCustomizeMode, "enter", "window.gCustomizeMode.enter"), !0;
					case "native-toolbar": {
						y();
						let e = Ee(i, "back-button");
						if (!R(e) || !z(e.focus)) throw V(t, "FENNEVIA_FIREFOX_BROWSER_TOOLS_CAPABILITY_MISSING", "firefox-browser-tools-action", "document.back-button.focus");
						try {
							Reflect.apply(e.focus, e, [Object.freeze({ preventScroll: !0 })]);
						} catch (e) {
							throw V(t, "FENNEVIA_FIREFOX_BROWSER_TOOLS_ACTION_FAILED", "firefox-browser-tools-action", "document.back-button.focus", e);
						}
						return !0;
					}
				}
				throw V(t, "FENNEVIA_FIREFOX_BROWSER_TOOLS_ACTION_INVALID", "firefox-browser-tools-action", "browser-tools.action");
			} finally {
				--l;
			}
		},
		snapshot() {
			return je(ke(_()));
		},
		subscribe(e) {
			if (_(), typeof e != "function") throw V(t, "FENNEVIA_FIREFOX_BROWSER_TOOLS_LISTENER_INVALID", "firefox-browser-tools-subscribe", "browser-tools.subscribe");
			h.add(e);
			let n = !0;
			return Object.freeze(() => n ? (n = !1, h.delete(e), !0) : !1);
		}
	});
	try {
		t.assertRequiredCapabilities(), v();
		let e = _().document;
		if (!ye(e)) throw V(t, "FENNEVIA_FIREFOX_BROWSER_TOOLS_CAPABILITY_MISSING", "firefox-browser-tools-capability", "document.addEventListener.removeEventListener");
		m.push(t.subscribe(e, "popupshown", M, de), t.subscribe(e, "popuphidden", M, de));
	} catch (e) {
		c = !0, s = null;
		for (let e of m.reverse()) try {
			e();
		} catch {}
		throw e;
	}
	return Object.freeze({
		assertRequiredCapabilities: v,
		browserTools: P,
		dispose() {
			if (c) return !1;
			c = !0;
			let e = s;
			u = null, h.clear();
			for (let e of Array.from(g)) g.delete(e), e.resolve(!1);
			if (e) {
				for (let t of fe) {
					let n = Ee(e, t);
					if (xe(n) && Me(n)) try {
						Reflect.apply(n.hidePopup, n, []);
					} catch {}
					T(t);
				}
				A();
			}
			s = null;
			for (let e of m.reverse()) try {
				e();
			} catch {}
			return m.length = 0, f(), !0;
		},
		snapshot() {
			return Object.freeze({
				disposed: c,
				pendingActionCount: l
			});
		}
	});
}
// src/app/edge-surfaces/contracts.ts
var Ke = Object.freeze([
	"single-dynamic",
	"single-reserved",
	"multiple-dynamic",
	"multiple-reserved"
]);
Object.freeze(["default", "new-tab-highlight"]);
var qe = Object.freeze({
	defaultProgrammaticRevealMs: 1200,
	hideDelayMs: 300,
	maximumProgrammaticRevealMs: 1e4,
	windowLeaveHideDelayMs: 800
}), Je = Object.freeze({
	hideDelayMs: Object.freeze({
		max: 5e3,
		min: 100
	}),
	programmaticRevealMs: Object.freeze({
		max: 1e4,
		min: 400
	}),
	triggerThicknessCssPixels: Object.freeze({
		max: 24,
		min: 6
	}),
	windowLeaveHideDelayMs: Object.freeze({
		max: 5e3,
		min: 100
	})
}), Ye = Object.freeze({
	hideDelayMs: qe.hideDelayMs,
	programmaticRevealMs: qe.defaultProgrammaticRevealMs,
	triggerThicknessCssPixels: 12,
	windowLeaveHideDelayMs: qe.windowLeaveHideDelayMs
}), Xe = "multiple-dynamic";
function Ze(e) {
	return Ke.includes(e);
}
// src/app/toolbar-widgets/contracts.ts
var Qe = Object.freeze([
	"built-in",
	"extension-action",
	"project",
	"separator",
	"spacer",
	"spring"
]), $e = Object.freeze([
	"top",
	"left",
	"right",
	"bottom"
]), et = Object.freeze([
	"address-launcher",
	"application-menu",
	"back",
	"bookmarks",
	"close-window",
	"customize-shell",
	"downloads-status",
	"extensions",
	"forward",
	"home",
	"minimize-window",
	"new-tab",
	"private-indicator",
	"reload-stop",
	"settings",
	"show-bookmarks",
	"show-downloads",
	"show-translate",
	"tabs",
	"toggle-maximize-window",
	"trust"
]), tt = new Set(et), nt = Object.freeze([
	"",
	"address",
	"tabs",
	"bookmarks",
	"downloads"
]), rt = Object.freeze([
	"address-launcher",
	"tabs",
	"bookmarks",
	"downloads-status"
]), it = new Set(rt), at = Object.freeze([
	"trust",
	"new-tab",
	"show-bookmarks",
	"show-downloads"
]), ot = new Set(at), st = Object.freeze([
	"address-launcher",
	"trust",
	"tabs",
	"new-tab",
	"bookmarks",
	"show-bookmarks",
	"downloads-status",
	"show-downloads"
]), ct = new Set(st), lt = Object.freeze({
	"address-launcher": "address",
	bookmarks: "bookmarks",
	"downloads-status": "downloads",
	"new-tab": "tabs",
	"show-bookmarks": "bookmarks",
	"show-downloads": "downloads",
	tabs: "tabs",
	trust: "address"
}), ut = Object.freeze([
	"address-launcher",
	"bookmarks",
	"customize-shell",
	"downloads-status",
	"private-indicator",
	"tabs"
]), dt = new Set(ut), ft = Object.freeze([
	"built-in",
	"extension-action",
	"feature",
	"feature-companion",
	"project",
	"container",
	"wrapper",
	"special"
]), pt = Object.freeze([
	"address-only",
	"with-site-status",
	"tabs-only",
	"with-new-tab"
]), mt = Object.freeze([
	"auto",
	"light",
	"dark"
]), ht = Object.freeze([
	"compact",
	"cozy",
	"comfortable"
]), gt = Object.freeze(["tabs-left", "tabs-right"]), _t = Object.freeze([
	"loading",
	"downloads",
	"off"
]), vt = Object.freeze(["row", "column"]), yt = Object.freeze(["none", "standard"]), bt = Object.freeze([
	"center",
	"expanded",
	"padding"
]), xt = Object.freeze({
	autoHideDelay: Je.hideDelayMs,
	blur: Object.freeze({
		max: 32,
		min: 0
	}),
	edgeTriggerSize: Je.triggerThicknessCssPixels,
	fontSize: Object.freeze({
		max: 14,
		min: 11
	}),
	motion: Object.freeze({
		max: 400,
		min: 0
	}),
	radius: Object.freeze({
		max: 16,
		min: 0
	}),
	saturation: Object.freeze({
		max: 180,
		min: 100
	}),
	shadow: Object.freeze({
		max: 100,
		min: 0
	}),
	shortcutHintDuration: Object.freeze({
		max: 1e4,
		min: 0
	}),
	surfaceOpacity: Object.freeze({
		max: 100,
		min: 50
	}),
	temporaryRevealDuration: Je.programmaticRevealMs,
	windowLeaveHideDelay: Je.windowLeaveHideDelayMs
}), St = /^#[0-9A-Fa-f]{6}$/u, Ct = Object.freeze([
	"accent",
	"border",
	"chromeBackground",
	"surface",
	"text"
]), wt = /^[a-z][a-z0-9-]{0,63}$/u, Tt = Object.freeze([
	"separator",
	"spacer",
	"spring"
]), H = (e) => {
	let t = Error(e);
	return t.name = "FenneviaToolbarWidgetsStateError", Object.defineProperties(t, {
		fenneviaCode: {
			enumerable: !1,
			value: e
		},
		fenneviaPhase: {
			enumerable: !1,
			value: "toolbar-widgets-state"
		}
	}), t;
}, Et = Object.freeze(["address-only", "with-site-status"]), Dt = Object.freeze(["tabs-only", "with-new-tab"]), Ot = Object.freeze([]);
function kt(e) {
	return e === "address-launcher" ? Et : e === "tabs" ? Dt : Ot;
}
function At(e) {
	return kt(e)[0] ?? "";
}
function jt(e, t) {
	return typeof t == "string" && kt(e).includes(t);
}
// src/app/toolbar-widgets/validation.ts
function Mt(e) {
	let t = new Set(e);
	return (e) => typeof e == "string" && t.has(e);
}
Mt(Qe);
var Nt = Mt($e), Pt = Mt(pt), Ft = Mt(vt), It = Mt(yt);
Mt(bt), Mt(ft), Mt(nt);
var Lt = Mt(mt), Rt = Mt(ht), zt = Mt(Ct), Bt = Mt(gt), Vt = Mt(_t);
Mt(Tt);
function Ht(e) {
	return typeof e == "string" && wt.test(e);
}
function Ut() {
	return Object.freeze({
		allowCompactWindow: !1,
		bottomPanelEnabled: !0,
		bottomProgressLight: "downloads",
		leftPanelEnabled: !0,
		panelDodgeMode: Xe,
		rightPanelEnabled: !0,
		sidePanelLayout: "tabs-left",
		topProgressLight: "loading"
	});
}
function Wt(e) {
	if (!e || typeof e != "object" || typeof e.allowCompactWindow != "boolean" || typeof e.bottomPanelEnabled != "boolean" || !Vt(e.bottomProgressLight) || typeof e.leftPanelEnabled != "boolean" || !Ze(e.panelDodgeMode) || typeof e.rightPanelEnabled != "boolean" || !Bt(e.sidePanelLayout) || !Vt(e.topProgressLight)) throw H("FENNEVIA_TOOLBAR_WIDGETS_STATE_PANELS_INVALID");
	return Object.freeze({
		allowCompactWindow: e.allowCompactWindow,
		bottomPanelEnabled: e.bottomPanelEnabled,
		bottomProgressLight: e.bottomProgressLight,
		leftPanelEnabled: e.leftPanelEnabled,
		panelDodgeMode: e.panelDodgeMode,
		rightPanelEnabled: e.rightPanelEnabled,
		sidePanelLayout: e.sidePanelLayout,
		topProgressLight: e.topProgressLight
	});
}
function Gt(e) {
	if (!e || typeof e != "object") throw H("FENNEVIA_TOOLBAR_WIDGETS_STATE_PANELS_INVALID");
	let t = Object.keys(e), n = Wt({
		...Ut(),
		...e
	});
	if (t.length === 0 || t.some((e) => !Object.hasOwn(n, e))) throw H("FENNEVIA_TOOLBAR_WIDGETS_STATE_PANELS_INVALID");
	let r = {};
	for (let i of t) {
		let t = i;
		if (e[t] !== n[t]) throw H("FENNEVIA_TOOLBAR_WIDGETS_STATE_PANELS_INVALID");
		Object.assign(r, { [t]: n[t] });
	}
	return Object.freeze(r);
}
function Kt() {
	return Object.freeze({
		accent: "",
		autoHideDelay: Ye.hideDelayMs,
		blur: 18,
		border: "",
		chromeBackground: "",
		density: "cozy",
		edgeTriggerSize: Ye.triggerThicknessCssPixels,
		fontSize: 12,
		motion: 180,
		radius: 4,
		saturation: 145,
		shadow: 50,
		shortcutHintDuration: 600,
		surface: "",
		surfaceOpacity: 94,
		temporaryRevealDuration: Ye.programmaticRevealMs,
		text: "",
		theme: "auto",
		windowLeaveHideDelay: Ye.windowLeaveHideDelayMs
	});
}
var qt = (e, t) => typeof e == "number" && Number.isSafeInteger(e) && e >= t.min && e <= t.max;
function Jt(e) {
	return typeof e == "string" ? e === "" ? "" : St.test(e) ? e.toLowerCase() : null : null;
}
var Yt = (e) => Jt(e);
function Xt(e) {
	if (!e || typeof e != "object") throw H("FENNEVIA_TOOLBAR_WIDGETS_STATE_STYLE_INVALID");
	let t = Yt(e.accent), n = Yt(e.border), r = Yt(e.chromeBackground), i = Yt(e.surface), a = Yt(e.text);
	if (t === null || n === null || r === null || i === null || a === null || !qt(e.autoHideDelay, xt.autoHideDelay) || !qt(e.blur, xt.blur) || !Rt(e.density) || !qt(e.edgeTriggerSize, xt.edgeTriggerSize) || !qt(e.fontSize, xt.fontSize) || !qt(e.motion, xt.motion) || !qt(e.radius, xt.radius) || !qt(e.saturation, xt.saturation) || !qt(e.shadow, xt.shadow) || !qt(e.shortcutHintDuration, xt.shortcutHintDuration) || !qt(e.surfaceOpacity, xt.surfaceOpacity) || !qt(e.temporaryRevealDuration, xt.temporaryRevealDuration) || !Lt(e.theme) || !qt(e.windowLeaveHideDelay, xt.windowLeaveHideDelay)) throw H("FENNEVIA_TOOLBAR_WIDGETS_STATE_STYLE_INVALID");
	return Object.freeze({
		accent: t,
		autoHideDelay: e.autoHideDelay,
		blur: e.blur,
		border: n,
		chromeBackground: r,
		density: e.density,
		edgeTriggerSize: e.edgeTriggerSize,
		fontSize: e.fontSize,
		motion: e.motion,
		radius: e.radius,
		saturation: e.saturation,
		shadow: e.shadow,
		shortcutHintDuration: e.shortcutHintDuration,
		surface: i,
		surfaceOpacity: e.surfaceOpacity,
		temporaryRevealDuration: e.temporaryRevealDuration,
		text: a,
		theme: e.theme,
		windowLeaveHideDelay: e.windowLeaveHideDelay
	});
}
function Zt(e) {
	if (!e || typeof e != "object") throw H("FENNEVIA_TOOLBAR_WIDGETS_STATE_STYLE_INVALID");
	let t = Object.keys(e), n = {};
	for (let r of t) if (zt(r)) {
		let t = Yt(e[r]);
		if (t === null) throw H("FENNEVIA_TOOLBAR_WIDGETS_STATE_STYLE_INVALID");
		Object.assign(n, { [r]: t });
	} else Object.assign(n, { [r]: e[r] });
	let r = Xt({
		...Kt(),
		...n
	});
	if (t.length === 0 || t.some((e) => !Object.hasOwn(r, e)) || t.some((e) => n[e] !== r[e])) throw H("FENNEVIA_TOOLBAR_WIDGETS_STATE_STYLE_INVALID");
	let i = {};
	for (let e of t) {
		let t = e;
		Object.assign(i, { [t]: r[t] });
	}
	return Object.freeze(i);
}
var Qt = (e) => typeof e == "number" && Number.isSafeInteger(e) && e >= 0 && e <= 48;
function $t(e) {
	if (!Array.isArray(e) || e.length > 4 || e.some((e) => !Qt(e))) throw H("FENNEVIA_TOOLBAR_WIDGETS_STATE_LAYOUT_PATH_INVALID");
	return Object.freeze([...e]);
}
function en(e) {
	if (!e || typeof e != "object" || !Nt(e.zone)) throw H("FENNEVIA_TOOLBAR_WIDGETS_STATE_LAYOUT_PATH_INVALID");
	return Object.freeze({
		path: $t(e.path),
		zone: e.zone
	});
}
function tn() {
	return Object.freeze({
		bottom: Object.freeze([]),
		left: Object.freeze([]),
		right: Object.freeze([]),
		top: Object.freeze([])
	});
}
function nn() {
	return Object.freeze({
		allowMultiplePlacements: !1,
		available: !1,
		canEdit: !1,
		layout: tn(),
		layoutState: "default",
		palette: Object.freeze([]),
		panels: Ut(),
		panelsCustomized: !1,
		style: Kt()
	});
}
var rn = (e) => typeof e == "number" && Number.isSafeInteger(e) && e >= 0;
function an(e) {
	if (!e || typeof e != "object") throw H("FENNEVIA_TOOLBAR_WIDGETS_STATE_EDIT_INVALID");
	switch (e.type) {
		case "add-node":
			if (!Ht(e.token) || !Nt(e.zone) || !Qt(e.index) || !rn(e.revision)) throw H("FENNEVIA_TOOLBAR_WIDGETS_STATE_EDIT_INVALID");
			return Object.freeze({
				index: e.index,
				parentPath: $t(e.parentPath),
				revision: e.revision,
				token: e.token,
				type: "add-node",
				zone: e.zone
			});
		case "move-node": {
			let t = en(e.from);
			if (t.path.length === 0 || !e.to || typeof e.to != "object" || !Nt(e.to.zone) || !Qt(e.to.index) || !rn(e.revision)) throw H("FENNEVIA_TOOLBAR_WIDGETS_STATE_EDIT_INVALID");
			return Object.freeze({
				from: t,
				revision: e.revision,
				to: Object.freeze({
					index: e.to.index,
					parentPath: $t(e.to.parentPath),
					zone: e.to.zone
				}),
				type: "move-node"
			});
		}
		case "remove-node": {
			let t = en(e.location);
			if (t.path.length === 0 || !rn(e.revision)) throw H("FENNEVIA_TOOLBAR_WIDGETS_STATE_EDIT_INVALID");
			return Object.freeze({
				location: t,
				revision: e.revision,
				type: "remove-node"
			});
		}
		case "set-multiple-placements":
			if (typeof e.allow != "boolean" || !rn(e.revision)) throw H("FENNEVIA_TOOLBAR_WIDGETS_STATE_EDIT_INVALID");
			return Object.freeze({
				allow: e.allow,
				revision: e.revision,
				type: "set-multiple-placements"
			});
		case "set-container-direction": {
			let t = en(e.location);
			if (t.path.length === 0 || !Ft(e.direction) || !rn(e.revision)) throw H("FENNEVIA_TOOLBAR_WIDGETS_STATE_EDIT_INVALID");
			return Object.freeze({
				direction: e.direction,
				location: t,
				revision: e.revision,
				type: "set-container-direction"
			});
		}
		case "set-container-padding": {
			let t = en(e.location);
			if (t.path.length === 0 || !It(e.padding) || !rn(e.revision)) throw H("FENNEVIA_TOOLBAR_WIDGETS_STATE_EDIT_INVALID");
			return Object.freeze({
				location: t,
				padding: e.padding,
				revision: e.revision,
				type: "set-container-padding"
			});
		}
		case "set-node-style": {
			let t = en(e.location);
			if (t.path.length === 0 || !Pt(e.style) || !rn(e.revision)) throw H("FENNEVIA_TOOLBAR_WIDGETS_STATE_EDIT_INVALID");
			return Object.freeze({
				location: t,
				revision: e.revision,
				style: e.style,
				type: "set-node-style"
			});
		}
		case "clean-layout":
		case "reset-layout":
			if (!rn(e.revision)) throw H("FENNEVIA_TOOLBAR_WIDGETS_STATE_EDIT_INVALID");
			return Object.freeze({
				revision: e.revision,
				type: e.type
			});
		case "set-style": return Object.freeze({
			style: Zt(e.style),
			type: "set-style"
		});
		case "reset-style": return Object.freeze({ type: "reset-style" });
		case "set-panels": return Object.freeze({
			panels: Gt(e.panels),
			type: "set-panels"
		});
		case "reset-panels": return Object.freeze({ type: "reset-panels" });
		default: throw H("FENNEVIA_TOOLBAR_WIDGETS_STATE_EDIT_INVALID");
	}
}
// src/app/settings-transfer.ts
var on = /^settings-import-[0-9a-f-]{36}$/u, sn = () => {
	throw Error("FENNEVIA_SETTINGS_TRANSFER_CONTRACT_INVALID");
};
function cn(e) {
	if (!e || typeof e != "object") return sn();
	let t = e;
	return t.type === "cancel" ? Object.freeze({ type: "cancel" }) : t.type === "apply-import" && typeof t.token == "string" && on.test(t.token) ? Object.freeze({
		type: t.type,
		token: t.token
	}) : (t.type === "export" || t.type === "prepare-import") && typeof t.title == "string" && t.title.length > 0 && t.title.length <= 120 && !t.title.includes("\0") ? Object.freeze({
		type: t.type,
		title: t.title
	}) : sn();
}
// src/firefox/customize-model.ts
var ln = Object.freeze([
	"separator",
	"spacer",
	"spring"
]), un = new Set(ln), dn = Object.freeze({
	adoptedMaxEntries: 64,
	serializedMaxLength: 16384,
	widgetIdMaxLength: 128,
	zoneMaxEntries: 48
}), fn = /^[A-Za-z0-9_.-]{1,128}$/u;
function pn(e) {
	let t = Error(e);
	return t.name = "FenneviaCustomizeModelError", Object.defineProperties(t, {
		fenneviaCode: {
			enumerable: !1,
			value: e
		},
		fenneviaPhase: {
			enumerable: !1,
			value: "customize-model"
		}
	}), t;
}
function mn(e) {
	return typeof e == "string" && un.has(e);
}
function hn(e) {
	return typeof e == "string" && fn.test(e);
}
function gn(e) {
	if (!e || typeof e != "object") throw pn("FENNEVIA_CUSTOMIZE_MODEL_ENTRY_INVALID");
	let t = e;
	if (t.type === "widget" && hn(t.id)) return Object.freeze({
		id: t.id,
		type: "widget"
	});
	if (t.type === "special" && mn(t.kind)) return Object.freeze({
		kind: t.kind,
		type: "special"
	});
	if (t.type === "fennevia" && (t.id === "show-bookmarks" || t.id === "show-downloads" || t.id === "show-translate")) return Object.freeze({
		id: t.id,
		type: "fennevia"
	});
	throw pn("FENNEVIA_CUSTOMIZE_MODEL_ENTRY_INVALID");
}
function _n(e) {
	if (!e || typeof e != "object") throw pn("FENNEVIA_CUSTOMIZE_MODEL_LAYOUT_INVALID");
	let t = e, n = [];
	for (let e of $e) {
		let r = t[e];
		if (!Array.isArray(r) || r.length > dn.zoneMaxEntries) throw pn("FENNEVIA_CUSTOMIZE_MODEL_LAYOUT_INVALID");
		n.push([e, Object.freeze(r.map(gn))]);
	}
	return Object.freeze(Object.fromEntries(n));
}
function vn(e) {
	if (!e || typeof e != "object") throw pn("FENNEVIA_CUSTOMIZE_MODEL_LAYOUT_INVALID");
	let t = e;
	if (t.version !== 1 || !Array.isArray(t.adopted) || t.adopted.length > dn.adoptedMaxEntries || t.adopted.some((e) => !hn(e))) throw pn("FENNEVIA_CUSTOMIZE_MODEL_LAYOUT_INVALID");
	return Object.freeze({
		adopted: Object.freeze([...t.adopted]),
		version: 1,
		zones: _n(t.zones)
	});
}
function yn(e) {
	if (typeof e != "string" || e === "" || e.length > dn.serializedMaxLength) return null;
	try {
		return vn(JSON.parse(e));
	} catch {
		return null;
	}
}
function bn(e) {
	if (typeof e != "string" || e === "" || e.length > dn.serializedMaxLength) return null;
	try {
		let t = JSON.parse(e);
		return !t || typeof t != "object" || t.version !== 1 ? null : Xt({
			...Kt(),
			...t,
			version: void 0
		});
	} catch {
		return null;
	}
}
function xn(e) {
	return JSON.stringify({
		...Xt(e),
		version: 1
	});
}
var Sn = new Set([
	"allowCompactWindow",
	"bottomDownloadsEnabled",
	"bottomProgressLight",
	"sidePanelLayout",
	"topProgressLight",
	"version"
]), Cn = new Set([
	"allowCompactWindow",
	"bottomPanelEnabled",
	"bottomProgressLight",
	"leftPanelEnabled",
	"rightPanelEnabled",
	"sidePanelLayout",
	"topProgressLight",
	"version"
]), wn = new Set([
	"allowCompactWindow",
	"bottomPanelEnabled",
	"bottomProgressLight",
	"leftPanelEnabled",
	"panelDodgeMode",
	"rightPanelEnabled",
	"sidePanelLayout",
	"topProgressLight",
	"version"
]);
function Tn(e) {
	if (typeof e != "string" || e === "" || e.length > dn.serializedMaxLength) return null;
	try {
		let t = JSON.parse(e);
		if (!t || typeof t != "object") return null;
		if (t.version === 1 && Object.keys(t).every((e) => Sn.has(e))) {
			let e = Ut();
			return Wt({
				...e,
				allowCompactWindow: t.allowCompactWindow ?? e.allowCompactWindow,
				bottomPanelEnabled: t.bottomDownloadsEnabled ?? e.bottomPanelEnabled,
				bottomProgressLight: t.bottomProgressLight ?? e.bottomProgressLight,
				sidePanelLayout: t.sidePanelLayout ?? e.sidePanelLayout,
				topProgressLight: t.topProgressLight ?? e.topProgressLight
			});
		}
		return t.version === 2 && Object.keys(t).every((e) => Cn.has(e)) || t.version === 3 && Object.keys(t).every((e) => wn.has(e)) ? Wt({
			...Ut(),
			...t,
			version: void 0
		}) : null;
	} catch {
		return null;
	}
}
function En(e) {
	return JSON.stringify({
		...Wt(e),
		version: 3
	});
}
// src/firefox/downloads/support.ts
var Dn = "resource://gre/modules/Downloads.sys.mjs", On = (e) => typeof e == "object" && !!e, kn = (e) => typeof e == "function", An = (e) => {
	let t = e.snapshot();
	return Object.freeze({
		buildId: t.buildId,
		firefoxVersion: t.firefoxVersion,
		windowKind: t.windowKind
	});
}, jn = (e, t, n, r, i) => new g({
	cause: i,
	code: t,
	context: An(e),
	phase: n,
	symbol: r
}), Mn = (e) => typeof e == "number" && Number.isFinite(e) && Number.isSafeInteger(e) && e >= 0, Nn = (e, t) => {
	if (!On(t) || typeof t.stopped != "boolean" || typeof t.succeeded != "boolean" || typeof t.canceled != "boolean" || typeof t.hasPartialData != "boolean" || typeof t.hasProgress != "boolean" || !Number.isInteger(t.progress) || t.progress < 0 || t.progress > 100 || !Mn(t.currentBytes) || !Mn(t.totalBytes)) throw jn(e, "FENNEVIA_FIREFOX_DOWNLOAD_RECORD_INVALID", "firefox-downloads-event", "Download");
	return t;
}, Pn = (e) => e.stopped ? e.succeeded ? "succeeded" : e.error ? "failed" : e.canceled ? e.hasPartialData ? "paused" : "canceled" : "queued" : "active", Fn = (e) => e === "succeeded" || e === "failed" || e === "canceled", In = (e) => Math.min(e, 999), Ln = () => Object.freeze({
	activeCount: 0,
	aggregatePercent: null,
	canceledCount: 0,
	countOverflow: !1,
	failedCount: 0,
	items: Object.freeze([]),
	pausedCount: 0,
	phase: "loading",
	progressMode: "none",
	queuedCount: 0,
	revision: 0,
	succeededCount: 0,
	truncated: !1
});
// src/firefox/downloads/controller.ts
function Rn({ boundary: e, moduleLoader: t, onError: n, window: r }) {
	if (e.assertOwnsWindow(r), !On(r) || typeof t != "function" || typeof n != "function") throw jn(e, "FENNEVIA_FIREFOX_DOWNLOADS_OPTIONS_INVALID", "firefox-downloads-create", "ChromeUtils.importESModule");
	let i;
	try {
		i = t(Dn);
	} catch (t) {
		throw jn(e, "FENNEVIA_FIREFOX_DOWNLOADS_MODULE_LOAD_FAILED", "firefox-downloads-module-load", "ChromeUtils.importESModule", t);
	}
	let a = On(i) ? i.Downloads : void 0, o = a, s = e.snapshot().windowKind === "private" ? "private" : "public", c = s === "private" ? o?.PRIVATE : o?.PUBLIC, l = Object.freeze([
		Object.freeze({
			isAvailable: On,
			name: "firefox.downloads",
			read: () => a,
			symbol: "Downloads"
		}),
		Object.freeze({
			isAvailable: kn,
			name: "firefox.downloads-get-list",
			read: () => o?.getList,
			symbol: "Downloads.getList"
		}),
		Object.freeze({
			isAvailable: (e) => typeof e == "string",
			name: `firefox.downloads-${s}-list`,
			read: () => c,
			symbol: s === "private" ? "Downloads.PRIVATE" : "Downloads.PUBLIC"
		})
	]), u = r, d = null, f = !1, p = null, m = !0, h = 0, g = !1, v = !1, y = 0, x = 0, S = !1, C = Ln(), w = "", T = new Set(), E = e.createHandleRegistry("download"), D = new Map(), O = new WeakSet(), k = [], A = () => {
		if (f || !u) throw jn(e, "FENNEVIA_FIREFOX_DOWNLOADS_DISPOSED", "firefox-downloads-access", "window");
		if (p) throw p;
		return e.assertOwnsWindow(u), u;
	}, j = () => {
		let e = l.map((e) => {
			let t = !1, n;
			try {
				t = e.isAvailable(e.read());
			} catch (e) {
				n = e;
			}
			return Object.freeze({
				...n === void 0 ? {} : { cause: n },
				snapshot: Object.freeze({
					available: t,
					name: e.name,
					requirement: "required",
					symbol: e.symbol
				})
			});
		});
		return d && e.push(Object.freeze({ snapshot: Object.freeze({
			available: kn(d.addView),
			name: "firefox.downloads-list-add-view",
			requirement: "required",
			symbol: "DownloadList.addView"
		}) }), Object.freeze({ snapshot: Object.freeze({
			available: kn(d.removeView),
			name: "firefox.downloads-list-remove-view",
			requirement: "required",
			symbol: "DownloadList.removeView"
		}) })), Object.freeze(e);
	}, M = () => {
		A();
		let t = j(), n = t.find((e) => !e.snapshot.available);
		if (n) throw jn(e, "FENNEVIA_FIREFOX_DOWNLOADS_CAPABILITY_MISSING", "firefox-downloads-capability", n.snapshot.symbol, n.cause);
		return Object.freeze(t.map((e) => e.snapshot));
	}, N = (t) => p || (p = _(t) ? t : jn(e, "FENNEVIA_FIREFOX_DOWNLOADS_EVENT_FAILED", "firefox-downloads-event", "DownloadList.view", t), n(p), p), ee = (e) => {
		let t = D.get(e);
		if (!t) return !1;
		D.delete(e);
		let n = k.indexOf(e);
		return n !== -1 && k.splice(n, 1), E.release(t.id), !0;
	}, P = (e) => {
		let t = k.indexOf(e);
		for (t !== -1 && k.splice(t, 1), k.unshift(e); k.length > 3;) {
			let e = k.pop();
			e && ee(e);
		}
	}, F = (t) => {
		let n = Nn(e, t), r = Pn(n);
		if (m && (O.add(n), Fn(r))) return;
		let i = D.get(n);
		if (!(!i && Fn(r) && O.has(n))) {
			if (i || (i = {
				currentBytes: 0,
				download: n,
				hasProgress: !1,
				id: E.register(n),
				order: ++x,
				progressPercent: null,
				state: r,
				totalBytes: 0
			}, D.set(n, i)), i.currentBytes = n.currentBytes, i.hasProgress = n.hasProgress, i.progressPercent = r === "succeeded" ? 100 : n.hasProgress ? n.progress : null, i.state = r, i.totalBytes = n.totalBytes, Fn(r)) P(n);
			else {
				let e = k.indexOf(n);
				e !== -1 && k.splice(e, 1);
			}
		}
	}, te = (e) => {
		if (e.length === 0) return Object.freeze({
			mode: "none",
			percent: null
		});
		if (e.some((e) => !e.hasProgress)) return Object.freeze({
			mode: "indeterminate",
			percent: null
		});
		let t = 0, n = 0, r = 0, i = 0;
		for (let a of e) a.totalBytes > 0 ? (n += a.totalBytes, t += Math.min(a.currentBytes, a.totalBytes)) : (r += a.progressPercent ?? 0, i += 1);
		let a = n > 0 ? t / n * 100 : i > 0 ? r / i : 0;
		return Object.freeze({
			mode: "determinate",
			percent: Math.max(0, Math.min(100, Math.floor(a)))
		});
	}, ne = () => {
		let e = {
			active: [],
			canceled: [],
			failed: [],
			paused: [],
			queued: [],
			succeeded: []
		};
		for (let t of D.values()) e[t.state].push(t);
		for (let t of [
			"active",
			"paused",
			"queued"
		]) e[t].sort((e, t) => e.order - t.order);
		let t = k.map((e) => D.get(e)).filter((e) => !!e), n = [
			...e.active,
			...e.paused,
			...e.queued,
			...t
		], r = n.slice(0, 6).map((e) => Object.freeze({
			id: e.id,
			progressPercent: e.progressPercent,
			state: e.state
		})), i = te(e.active), a = Object.freeze({
			active: e.active.length,
			canceled: e.canceled.length,
			failed: e.failed.length,
			paused: e.paused.length,
			queued: e.queued.length,
			succeeded: e.succeeded.length
		}), o = Object.values(a).some((e) => e > 999);
		return Object.freeze({
			activeCount: In(a.active),
			aggregatePercent: i.percent,
			canceledCount: In(a.canceled),
			countOverflow: o,
			failedCount: In(a.failed),
			items: Object.freeze(r),
			pausedCount: In(a.paused),
			phase: v ? "ready" : "loading",
			progressMode: i.mode,
			queuedCount: In(a.queued),
			revision: y + 1,
			succeededCount: In(a.succeeded),
			truncated: n.length > 6 || o
		});
	}, I = () => {
		if (f || p || m || h > 0) {
			g = !0;
			return;
		}
		g = !1;
		let t = ne(), n = JSON.stringify({
			...t,
			revision: 0
		});
		if (n !== w) {
			w = n, y += 1, C = Object.freeze({
				...t,
				revision: y
			});
			for (let t of Array.from(T)) try {
				t(C);
			} catch (t) {
				N(jn(e, "FENNEVIA_FIREFOX_DOWNLOADS_SUBSCRIBER_FAILED", "firefox-downloads-notify", "downloads.subscribe", t));
				return;
			}
		}
	}, re = Object.freeze({
		onDownloadAdded(e) {
			if (!(f || p)) try {
				F(e), I();
			} catch (e) {
				N(e);
			}
		},
		onDownloadBatchEnded() {
			f || p || (h > 0 && --h, h === 0 && g && I());
		},
		onDownloadBatchStarting() {
			!f && !p && (h += 1);
		},
		onDownloadChanged(e) {
			if (!(f || p)) try {
				F(e), I();
			} catch (e) {
				N(e);
			}
		},
		onDownloadRemoved(t) {
			if (!(f || p)) try {
				let n = Nn(e, t);
				ee(n), I();
			} catch (e) {
				N(e);
			}
		}
	}), ie = b(() => {
		S && d && (S = !1, Reflect.apply(d.removeView, d, [re]));
	});
	e.assertRequiredCapabilities(), M();
	let L = (async () => {
		try {
			let t = await Reflect.apply(o.getList, o, [c]);
			if (f) return !0;
			if (!On(t) || !kn(t.addView) || !kn(t.removeView)) throw jn(e, "FENNEVIA_FIREFOX_DOWNLOADS_CAPABILITY_MISSING", "firefox-downloads-capability", !On(t) || !kn(t.addView) ? "DownloadList.addView" : "DownloadList.removeView");
			if (d = t, S = !0, Reflect.apply(d.addView, d, [re]), f) return ie(), !0;
			if (m = !1, h = 0, p) throw p;
			return v = !0, I(), !0;
		} catch (t) {
			if (f) return !0;
			throw p ?? N(_(t) ? t : jn(e, "FENNEVIA_FIREFOX_DOWNLOADS_INITIALIZATION_FAILED", "firefox-downloads-initialize", "Downloads.getList", t));
		}
	})();
	L.catch(() => void 0);
	let ae = Object.freeze({
		ready() {
			return A(), L;
		},
		snapshot() {
			return A(), C;
		},
		subscribe(t) {
			if (A(), typeof t != "function") throw jn(e, "FENNEVIA_FIREFOX_DOWNLOADS_LISTENER_INVALID", "firefox-downloads-subscribe", "downloads.subscribe");
			return T.add(t), b(() => {
				T.delete(t);
			});
		}
	});
	return Object.freeze({
		assertRequiredCapabilities: M,
		dispose() {
			if (f) return !1;
			f = !0, u = null, m = !1, h = 0, g = !1;
			let t;
			try {
				ie();
			} catch (e) {
				t = e;
			}
			T.clear(), D.clear(), k.length = 0;
			try {
				E.dispose();
			} catch (e) {
				t ??= e;
			}
			if (d = null, t !== void 0) throw jn(e, "FENNEVIA_FIREFOX_DOWNLOADS_DISPOSE_FAILED", "firefox-downloads-dispose", "DownloadList.removeView", t);
			return !0;
		},
		downloads: ae,
		ready() {
			return A(), L;
		},
		snapshot() {
			return Object.freeze({
				disposed: f,
				failed: p !== null,
				handleCount: E.snapshot().activeHandleCount,
				listKind: s,
				ready: v,
				revision: y,
				subscriberCount: T.size,
				viewRegistered: S
			});
		}
	});
}
// src/app/locale-state.ts
var zn = Object.freeze(["en", "zh-Hant"]), Bn = "en", Vn = new Set(zn), Hn = (e) => {
	let t = Error(e);
	return t.name = "FenneviaLocaleStateError", Object.defineProperties(t, {
		fenneviaCode: {
			enumerable: !1,
			value: e
		},
		fenneviaPhase: {
			enumerable: !1,
			value: "locale-state"
		}
	}), t;
}, Un = (e) => e.trim().replaceAll("_", "-").toLowerCase(), Wn = (e, t) => e === t || e.startsWith(`${t}-`);
function Gn(e) {
	return typeof e == "string" && Vn.has(e);
}
function Kn(e) {
	return typeof e != "string" || e.trim().length === 0 ? "en" : Wn(Un(e), "zh") ? "zh-Hant" : "en";
}
function qn(e) {
	if (!e || typeof e != "object" || !Gn(e.id)) throw Hn("FENNEVIA_LOCALE_STATE_SNAPSHOT_INVALID");
	return Object.freeze({ id: e.id });
}
function Jn(e = "en") {
	if (!Gn(e)) throw Hn("FENNEVIA_LOCALE_STATE_SNAPSHOT_INVALID");
	let t = Object.freeze({ id: e });
	return Object.freeze({
		snapshot() {
			return t;
		},
		subscribe() {
			return () => !1;
		}
	});
}
// src/app/i18n.ts
var Yn = Object.freeze({
	en: {
		"customize.tab.extensions": "Local extensions",
		"localExtensions.heading": "Local extensions",
		"localExtensions.help": "Import a Firefox-compatible folder or XPI/ZIP to keep using it after restart. Fennevia keeps a local copy. Signed extensions can use Firefox’s normal installation.",
		"localExtensions.addFile": "Add file…",
		"localExtensions.addFolder": "Add folder…",
		"localExtensions.addEnable": "Add and enable",
		"localExtensions.disableAll": "Disable all",
		"localExtensions.empty": "No local extensions added yet.",
		"localExtensions.enable": "Enable / retry",
		"localExtensions.disable": "Disable",
		"localExtensions.reload": "Reload",
		"localExtensions.updateFile": "Update from file…",
		"localExtensions.updateFolder": "Update from folder…",
		"localExtensions.update": "Update and enable",
		"localExtensions.remove": "Remove",
		"localExtensions.cancel": "Cancel",
		"localExtensions.version": "Version: ",
		"localExtensions.confirmHelp": "Only add extensions from authors you trust. This copy will run now and after future restarts using Firefox’s temporary-install mechanism. It does not receive Firefox’s usual signed-install prompt. Avoid installing the same extension through another tool at the same time.",
		"localExtensions.removeHelp": "Remove this managed copy and stop restoring it? Firefox may erase the extension’s settings and permissions. Your original download is kept.",
		"localExtensions.required": "Requested access and data declarations",
		"localExtensions.optional": "May request later — not granted here",
		"localExtensions.none": "None declared.",
		"localExtensions.site": "Websites: ",
		"localExtensions.data": "Data declaration: ",
		"localExtensions.otherPermission": "Permission: ",
		"localExtensions.native": "Firefox extension manager",
		"localExtensions.debugging": "Firefox debugging",
		"localExtensions.working": "Working…",
		"localExtensions.starting": "Reading local extension settings…",
		"localExtensions.unavailable": "Local extension management is unavailable in this window. Use Firefox’s native extension tools.",
		"localExtensions.private": "Manage local extensions from a normal window.",
		"localExtensions.recovery": "The saved registry could not be read safely. Automatic loading is stopped; the existing data was kept.",
		"localExtensions.done": "Completed.",
		"localExtensions.cancelled": "Cancelled.",
		"localExtensions.busy": "Another extension operation is running. Try again when it finishes.",
		"localExtensions.invalid": "Choose a valid Firefox extension with manifest.json at its root.",
		"localExtensions.unsupported-location": "Move the source to an ordinary folder on the Windows system drive. Network drives, links and other volumes are not supported yet.",
		"localExtensions.too-large": "The extension exceeds the import limits. See the local extension guide.",
		"localExtensions.missing-id": "This extension needs an author-provided Firefox ID to survive restarts. Ask the author for a Firefox build.",
		"localExtensions.incompatible": "Firefox could not accept this extension. Ask the author for a compatible build.",
		"localExtensions.conflict": "Another installation uses this extension ID. Automatic loading has stopped; manage the conflict in Firefox.",
		"localExtensions.changed": "The extension or saved settings changed. Select the source again to review it.",
		"localExtensions.corrupt": "The managed copy is missing or changed. Select a valid source to update it.",
		"localExtensions.failed": "The operation failed. Check Firefox’s extension tools, then retry.",
		"localExtensions.partial": "Only part of the operation completed. Some extensions may still be active. Check Firefox’s extension manager and retry.",
		"localExtensions.interrupted": "The previous load did not finish. It will wait for an explicit retry.",
		"localExtensions.state.disabled": "Disabled",
		"localExtensions.state.waiting": "Waiting for startup",
		"localExtensions.state.loading": "Loading…",
		"localExtensions.state.loaded": "Loaded",
		"localExtensions.state.conflict": "Installation conflict",
		"localExtensions.state.corrupt": "Copy missing or changed",
		"localExtensions.state.failed": "Load failed",
		"localExtensions.state.interrupted": "Previous load unfinished — retry required",
		"localExtensions.permission.storage": "Store extension data",
		"localExtensions.permission.tabs": "Read browser tab information",
		"localExtensions.permission.bookmarks": "Read and change bookmarks",
		"localExtensions.permission.history": "Read and change browsing history",
		"localExtensions.permission.downloads": "Manage downloads",
		"localExtensions.permission.cookies": "Access website cookies",
		"localExtensions.permission.webRequest": "Observe network requests",
		"localExtensions.permission.webRequestBlocking": "Block or change network requests",
		"localExtensions.permission.scripting": "Run scripts on permitted websites",
		"localExtensions.permission.nativeMessaging": "Communicate with installed native applications",
		"localExtensions.permission.clipboardRead": "Read clipboard contents",
		"localExtensions.permission.clipboardWrite": "Write to the clipboard",
		"localExtensions.permission.declarativeNetRequest": "Filter network requests using rules",
		"localExtensions.permission.privacy": "Change browser privacy settings",
		"localExtensions.permission.proxy": "Control proxy settings",
		"address.close": "Close",
		"address.closeAria": "Close address and search",
		"address.empty": "Enter an address or search.",
		"address.enterHint": "Enter to open · Escape to cancel",
		"address.fieldLabel": "Enter an address or search",
		"address.firefoxControls": "Firefox controls",
		"address.loading": "The current page is loading.",
		"address.nativeAccess": "Open Firefox address bar",
		"address.openSitePermissions": "Open Firefox site permissions. {label}",
		"address.openTrust": "Open Firefox site trust. Connection: {connection}. Protection: {protection}",
		"address.placeholder": "Search or enter address",
		"address.privateBrowsing": "Private browsing",
		"address.productName": "Fennevia",
		"address.statusSitePermissions": "Site permissions",
		"address.statusTrust": "Site trust",
		"address.submitting": "Opening with Firefox…",
		"address.submissionFailed": "Firefox could not open this entry. Native controls remain available.",
		"address.title": "Address and search",
		"address.tooLong": "Keep the address or search under {max} characters.",
		"address.unsafeScheme": "Executable address schemes are not opened here.",
		"suggestions.count": "{count} Firefox suggestions available.",
		"suggestions.empty": "Firefox found no suggestions.",
		"suggestions.failed": "Firefox suggestions are unavailable. Enter still opens the typed value.",
		"suggestions.heuristicBadge": "Best match",
		"suggestions.listAria": "Firefox address-bar suggestions",
		"suggestions.loading": "Getting suggestions from Firefox…",
		"suggestions.nativeBadge": "Open in Firefox",
		"suggestions.nativeResult": "Continue in the full Firefox address bar",
		"suggestions.source.actions": "Firefox action",
		"suggestions.source.addon": "Extension",
		"suggestions.source.bookmarks": "Bookmark",
		"suggestions.source.history": "History",
		"suggestions.source.other-local": "Firefox",
		"suggestions.source.other-network": "Firefox service",
		"suggestions.source.search": "Search",
		"suggestions.source.tabs": "Open tab",
		"suggestions.source.unknown": "Firefox result",
		"bookmarks.collapseLimit": "Collapse a folder before opening another deep branch.",
		"bookmarks.collapseFolder": "Collapse folder",
		"bookmarks.contextMenuAria": "Bookmark actions",
		"bookmarks.emptyFolder": "No bookmarks here.",
		"bookmarks.error": "Bookmarks are unavailable. Native Firefox tools remain usable.",
		"bookmarks.folderChanged": "This folder changed or was removed.",
		"bookmarks.folderLoadError": "Couldn't load this folder.",
		"bookmarks.folderPages": "Folder pages",
		"bookmarks.expandFolder": "Expand folder",
		"bookmarks.listAria": "Bookmarks in selected location",
		"bookmarks.loading": "Loading bookmark locations…",
		"bookmarks.loadingShort": "Loading…",
		"bookmarks.locationTitle": "Bookmark location",
		"bookmarks.manage": "Manage bookmarks",
		"bookmarks.next": "Next",
		"bookmarks.openFailed": "Firefox could not open that bookmark.",
		"bookmarks.openCurrent": "Open",
		"bookmarks.openNewTab": "Open in new tab",
		"bookmarks.openNewTabAria": "Open {title} in a new tab",
		"bookmarks.pageRange": "{start}–{end} of {total}",
		"bookmarks.panelAria": "Bookmarks",
		"bookmarks.previous": "Previous",
		"bookmarks.retry": "Retry",
		"bookmarks.separator": "Separator",
		"bookmarks.stale": "That bookmark was removed or changed. The list is refreshing.",
		"bookmarks.unsupported": "Executable and data bookmark links are not opened here.",
		"bookmarks.untitledBookmark": "Untitled bookmark",
		"bookmarks.untitledFolder": "Untitled folder",
		"chrome.host.bottom": "Fennevia bottom panel",
		"chrome.host.frame": "Fennevia floating browser shell",
		"chrome.host.left": "Fennevia left panel",
		"chrome.host.overlay": "Fennevia address and search popup layer",
		"chrome.host.right": "Fennevia right panel",
		"chrome.host.top": "Fennevia top panel",
		"connection.associated.badge": "Linked",
		"connection.associated.label": "Security belongs to an associated page",
		"connection.certificate-error.badge": "Cert",
		"connection.certificate-error.label": "Certificate error",
		"connection.extension.badge": "Extension",
		"connection.extension.label": "Extension page",
		"connection.https-only-error.badge": "HTTPS",
		"connection.https-only-error.label": "HTTPS-Only Mode could not establish a secure connection",
		"connection.internal.badge": "Firefox",
		"connection.internal.label": "Secure Firefox page",
		"connection.local.badge": "Local",
		"connection.local.label": "Local or potentially trustworthy resource",
		"connection.network-error.badge": "Error",
		"connection.network-error.label": "Network error page",
		"connection.not-secure.badge": "HTTP",
		"connection.not-secure.label": "Connection is not secure",
		"connection.secure.badge": "HTTPS",
		"connection.secure.label": "Secure connection",
		"connection.secure-certificate-override.badge": "HTTPS",
		"connection.secure-certificate-override.label": "Secure connection using a certificate exception",
		"connection.secure-qualified-certificate.badge": "HTTPS",
		"connection.secure-qualified-certificate.label": "Secure connection with a qualified website certificate",
		"connection.secure-verified-organization.badge": "HTTPS",
		"connection.secure-verified-organization.label": "Secure connection with verified organization information",
		"connection.unavailable.badge": "Info",
		"connection.unavailable.label": "Connection information is unavailable",
		"customize.addWidgetAria": "Add {label} to the {zone} panel",
		"customize.addToPanel": "Add widgets to",
		"customize.autoHideDelay": "Hide after entering page",
		"customize.autoHideDelayHelp": "How long a panel remains visible after the pointer moves into page content or another area inside Firefox.",
		"customize.bottomPanel": "Enable Bottom panel",
		"customize.bottomProgressLight": "Bottom light",
		"customize.changeToColumn": "Change Row to Column",
		"customize.changeToRow": "Change Column to Row",
		"customize.containerPadding": "Content padding",
		"customize.containerPaddingChanged": "Changed {label} content padding to {padding}.",
		"customize.containerPaddingFor": "Content padding for {label}",
		"customize.containerPaddingNone": "None",
		"customize.containerPaddingStandard": "Standard",
		"customize.closeAria": "Close customize panel",
		"customize.closeWidgetInspector": "Close widget settings",
		"customize.colorAccent": "Accent color",
		"customize.colorBorder": "Border color",
		"customize.colorCustomAria": "Custom {label} color",
		"customize.colorDefaultAria": "Default {label}",
		"customize.colorDefaultTitle": "Default",
		"customize.colorLabelAria": "{label} {color}",
		"customize.colorPanel": "Panel background",
		"customize.colorSwatchCustom": "Custom color",
		"customize.colorText": "Text color",
		"customize.colorWindow": "Window background",
		"customize.columnDropArea": "Column drop area",
		"customize.cleanPanels": "Clean all panels",
		"customize.settings.heading": "Settings backup",
		"customize.settings.help": "Save or restore your Fennevia layout, panels, appearance, and interaction settings as a JSON file. Browsing data is not included.",
		"customize.settings.export": "Export settings",
		"customize.settings.import": "Import settings",
		"customize.settings.confirmTitle": "Replace Fennevia settings?",
		"customize.settings.confirmDescription": "This file contains a layout with {count} widgets, plus panel, appearance, and interaction settings. Importing replaces your current Fennevia settings.",
		"customize.settings.missing": "{count} referenced Firefox widgets are unavailable here. Their positions will be kept; extensions are not installed by importing.",
		"customize.settings.cancel": "Cancel",
		"customize.settings.apply": "Replace settings",
		"customize.settings.working": "Working…",
		"customize.settings.exported": "Settings exported.",
		"customize.settings.imported": "Settings imported.",
		"customize.settings.cancelled": "Cancelled. Your settings were not changed.",
		"customize.settings.invalid": "This file is not a valid Fennevia settings backup. Your settings were not changed.",
		"customize.settings.unsupported": "This backup uses an unsupported format version. Your settings were not changed.",
		"customize.settings.too-large": "The settings file exceeds the 64 KiB limit. Your settings were not changed.",
		"customize.settings.unavailable": "Settings transfer is unavailable in this window.",
		"customize.settings.busy": "Another settings transfer is still running.",
		"customize.settings.changed": "Your settings changed while the file was open. Import the file again to review it.",
		"customize.settings.failed": "The operation could not be completed. Your Fennevia settings were preserved.",
		"customize.cleanPanelsCancel": "Cancel",
		"customize.cleanPanelsConfirm": "Clean panels",
		"customize.cleanPanelsConfirmDescription": "This removes every widget, row, column, wrapper, and space from all four panels. Customize will remain in the Top panel, and panel settings will not change.",
		"customize.cleanPanelsConfirmTitle": "Clean all panels?",
		"customize.density": "Density",
		"customize.density.comfortable": "Comfortable",
		"customize.density.compact": "Compact",
		"customize.density.cozy": "Cozy",
		"customize.dragCompleted": "Moved {label} to the {zone} panel.",
		"customize.dragDestination": "Move {label} to the {zone} panel at position {position}.",
		"customize.editFailed": "That change could not be applied. The layout may have just changed; try again.",
		"customize.editNodeWithHint": "Configure {label}. Press Enter to open widget settings.",
		"customize.required": "Customize must remain on an enabled panel.",
		"customize.edgeTriggerSize": "Edge trigger size",
		"customize.edgeTriggerSizeHelp": "Width of the invisible edge target. Larger values are easier to hit but cover more of the page edge.",
		"customize.emptyPalette": "Every available widget is already placed. Drop a widget here to remove it from a panel.",
		"customize.emptyPanelDrop": "Drop widgets here or select this panel for keyboard adds",
		"customize.emptyPanelSelected": "This panel is now the keyboard add target.",
		"customize.followingFirefox": "Fennevia default layout",
		"customize.guide.bottomRecipeAria": "Bottom Row containing Expanded, then Center, then Download status.",
		"customize.guide.bottomRecipeDescription": "Expanded fills the Bottom Row; Center keeps the status in the middle.",
		"customize.guide.bottomRecipeTitle": "Centered bottom status",
		"customize.guide.centerDescription": "Centers one child in the room it receives. Pair it with Expanded when you want a centered child across the remaining area.",
		"customize.guide.columnDescription": "Places children from top to bottom and sets vertical behavior for feature widgets.",
		"customize.guide.companionsDescription": "The wide tile is the feature itself; the smaller tile beside it is the action people commonly use with that feature. Either can still be placed independently.",
		"customize.guide.companionsTitle": "Main features and their companions",
		"customize.guide.controls": "Controls",
		"customize.guide.editingAdd": "Click, Enter, or Space to append a widget; drag when you need an exact nested position.",
		"customize.guide.editingChoose": "Choose the destination panel in Widgets, or focus an edge panel to make it the target.",
		"customize.guide.editingInspect": "Select a placed widget, then use the floating inspector to move, wrap, change direction, style, or remove it.",
		"customize.guide.editingRecover": "Use Reset layout to restore the Fennevia default. Clean all panels is the separate minimal-layout action.",
		"customize.guide.editingTitle": "Add and edit without guesswork",
		"customize.guide.edgesIntro": "Every edge already provides its first flow, so you usually add widgets directly before adding a nested Row or Column.",
		"customize.guide.edgesTitle": "Each edge starts with a direction",
		"customize.guide.expandedDescription": "Gives one child the remaining space along its parent Row or Column. This is the usual wrapper for Address, Tabs, Bookmarks, and Download status.",
		"customize.guide.flexibleSpaceDescription": "Consumes remaining space as an empty gap and pushes later siblings toward the far edge.",
		"customize.guide.horizontalEdges": "Top and Bottom · Row",
		"customize.guide.horizontalEdgesDescription": "Children run left to right. Use Expanded around the one item that should grow wider.",
		"customize.guide.intro": "Fennevia layouts are ordered flows, not a freeform canvas. Set direction with Row or Column, then use a wrapper only when a child needs sizing, centering, or padding.",
		"customize.guide.kicker": "Layout basics",
		"customize.guide.layoutWidgetsIntro": "Layout widgets shape other widgets. They do not create a new browser feature or another edge panel.",
		"customize.guide.layoutWidgetsTitle": "What each layout widget does",
		"customize.guide.paddingDescription": "Adds one consistent Fennevia inset around a single child; it does not store a custom pixel value.",
		"customize.guide.recipesIntro": "These combinations match the sizing logic used by the default layout.",
		"customize.guide.recipesTitle": "Three useful recipes",
		"customize.guide.rowDescription": "Places children from left to right and sets horizontal behavior for feature widgets.",
		"customize.guide.separatorDescription": "Draws a visual divider between neighboring groups without taking remaining space.",
		"customize.guide.sideRecipeAria": "Side Column containing New Tab followed by Expanded Tabs.",
		"customize.guide.sideRecipeDescription": "New Tab stays intrinsic while Expanded lets the tab list use the remaining height.",
		"customize.guide.sideRecipeTitle": "Full-height side tabs",
		"customize.guide.spaceDescription": "Adds a fixed empty gap. Use Flexible space instead when the gap should grow.",
		"customize.guide.title": "Build a layout that behaves predictably",
		"customize.guide.tools": "Tools",
		"customize.guide.topRecipeAria": "Top Row containing Controls, Expanded Address launcher, and Tools.",
		"customize.guide.topRecipeDescription": "Controls and tools stay compact while Expanded gives Address the remaining width.",
		"customize.guide.topRecipeTitle": "Flexible top bar",
		"customize.guide.verticalEdges": "Left and Right · Column",
		"customize.guide.verticalEdgesDescription": "Children run top to bottom. Use Expanded around the one item that should grow taller.",
		"customize.interaction": "Interaction",
		"customize.interactionHelp": "These settings apply to all four edge panels. Focus, keyboard access, and open popups always keep a panel visible.",
		"customize.labelAccent": "Accent",
		"customize.labelBlur": "Blur",
		"customize.labelBorder": "Border",
		"customize.labelCorners": "Corners",
		"customize.labelMotion": "Motion",
		"customize.labelOpacity": "Opacity",
		"customize.labelPanels": "Panels",
		"customize.labelSaturate": "Saturate",
		"customize.labelShadow": "Shadow",
		"customize.labelSize": "Size",
		"customize.labelType": "Type",
		"customize.labelWindow": "Window",
		"customize.layoutResetRequired": "Your saved layout is too large to migrate. The default layout is shown. Reset layout discards the saved layout and restores editing and settings transfer.",
		"customize.layoutCustomized": "Your Fennevia layout",
		"customize.multiplePlacements": "Allow compatible widgets in multiple positions",
		"customize.multiplePlacementsHelp": "Window controls and other compatible actions may be repeated. Tabs, bookmarks, download status, the address launcher, private indicator, and Customize remain single-instance. Rows, columns, Center, Expanded, Padding, separators, spaces, and flexible spaces are always repeatable.",
		"customize.moveAfter": "Move after",
		"customize.moveBefore": "Move before",
		"customize.moveIntoPrevious": "Move into previous layout group",
		"customize.moveOut": "Move out of container",
		"customize.nodeSelected": "Selected {label} for layout editing.",
		"customize.nodeSelectionCleared": "Layout selection cleared.",
		"customize.paletteAria": "Available widgets",
		"customize.paletteCategoriesAria": "Widget categories",
		"customize.paletteCategoryAll": "All",
		"customize.paletteCategoryBrowser": "Fennevia",
		"customize.paletteCategoryFeature": "Main features",
		"customize.paletteCategoryFirefox": "Firefox",
		"customize.paletteCategoryLayout": "Layout",
		"customize.paletteDestination": "Click adds to the {zone} panel",
		"customize.paletteFilterCount": "{count} widgets shown",
		"customize.paletteNoResults": "No widgets match this search and category.",
		"customize.paletteSearch": "Search widgets",
		"customize.paletteSearchPlaceholder": "Search available widgets",
		"customize.panelAria": "Customize Fennevia shell",
		"customize.panelDodge.multipleDynamic": "Multiple panels · Dynamic clearance",
		"customize.panelDodge.multipleReserved": "Multiple panels · Reserved edge lanes",
		"customize.panelDodge.singleDynamic": "Single panel · Dynamic clearance",
		"customize.panelDodge.singleReserved": "Single panel · Reserved edge lanes",
		"customize.panelDodgeHelp": "Dynamic clearance avoids only visible neighbors. Reserved lanes always leave room for enabled adjacent panels. New tabs may briefly reveal Tabs in either single-panel mode.",
		"customize.panelDodgeMode": "Panel reveal and clearance",
		"customize.panelLayoutAria": "{zone} panel layout",
		"customize.allowCompactWindow": "Allow smaller than Firefox minimum window size",
		"customize.allowCompactWindowHelp": "Firefox chrome normally refuses to shrink below its official minimum. Enable this to resize smaller while Fennevia is active. Caption buttons and some chrome may clip. The operating system still keeps its own floor.",
		"customize.panels": "Panels and progress lights",
		"customize.panelsHelp": "Enable the optional Left, Right, and Bottom panels, choose what each gutter light reports, or allow a smaller-than-Firefox window size. The Top panel always remains enabled.",
		"customize.progressLight.downloads": "Downloads",
		"customize.progressLight.loading": "Page loading",
		"customize.progressLight.off": "Off",
		"customize.resetLayout": "Reset layout",
		"customize.resetPanels": "Reset panels and lights",
		"customize.resetStyle": "Reset appearance and interaction",
		"customize.removeNode": "Remove from layout",
		"customize.rowDropArea": "Row drop area",
		"customize.shortcutHintDuration": "Shortcut tips",
		"customize.shortcutHintDurationHelp": "How long keyboard shortcut tips stay visible when an edge panel opens. Set to 0 to hide them entirely.",
		"customize.shortcutHintOff": "Off",
		"customize.leftPanel": "Enable Left panel",
		"customize.rightPanel": "Enable Right panel",
		"customize.style": "Appearance",
		"customize.tab.appearance": "Appearance",
		"customize.tab.guide": "Guide",
		"customize.tab.interaction": "Interaction",
		"customize.tab.panels": "Panels",
		"customize.tab.widgets": "Widgets",
		"customize.tabsAria": "Customize sections",
		"customize.styleBlur": "Glass blur",
		"customize.styleFontSize": "Font size",
		"customize.styleMotion": "Motion duration",
		"customize.styleOpacity": "Surface opacity",
		"customize.styleRadius": "Corner radius",
		"customize.styleSaturation": "Glass saturation",
		"customize.styleShadow": "Shadow intensity",
		"customize.temporaryRevealDuration": "Temporary reveal",
		"customize.temporaryRevealDurationHelp": "How long actions such as Show bookmarks reveal a panel when it is not otherwise held.",
		"customize.topProgressLight": "Top light",
		"customize.theme": "Theme",
		"customize.theme.auto": "Auto",
		"customize.theme.dark": "Dark",
		"customize.theme.light": "Light",
		"customize.windowLeaveHideDelay": "Hide after leaving window",
		"customize.windowLeaveHideDelayHelp": "How long a panel remains visible after the pointer leaves the Firefox window.",
		"customize.widgetStyle": "Style",
		"customize.widgetStyleAddressOnly": "Address only",
		"customize.widgetStyleChanged": "Changed {label} style to {style}.",
		"customize.widgetStyleFor": "Style for {label}",
		"customize.widgetStyleTabsOnly": "Tabs only",
		"customize.widgetStyleWithNewTab": "Tabs with New Tab button",
		"customize.widgetStyleWithSiteStatus": "Address with site status",
		"customize.widgetWorkflow": "Choose a destination, then click a widget to append it or drag for exact placement. Select a placed widget to open its layout inspector.",
		"customize.widgetInspectorAria": "Settings for {label}",
		"customize.widgetInspectorToolbar": "Layout actions for {label}",
		"customize.wrapperDropArea": "{label} drop area",
		"customize.title": "Customize Fennevia",
		"customize.unavailable": "Customization is unavailable in this window. The fixed Fennevia controls and native Firefox customize mode remain usable.",
		"customize.zone.bottom": "bottom",
		"customize.zone.left": "left",
		"customize.zone.right": "right",
		"customize.zone.top": "top",
		"downloads.activeOne": "{count} download active",
		"downloads.activeOther": "{count} downloads active",
		"downloads.canceled": "Canceled",
		"downloads.canceledOne": "{count} download canceled",
		"downloads.canceledOther": "{count} downloads canceled",
		"downloads.detailCanceled": "No transfer is active",
		"downloads.detailFailed": "Use Firefox Downloads for details",
		"downloads.detailFinished": "No transfer is active",
		"downloads.detailIdle": "The surface stays quiet until needed",
		"downloads.detailIndeterminate": "Total size is not yet known",
		"downloads.detailLoading": "Waiting for the native list",
		"downloads.detailOverall": "{percent}% overall",
		"downloads.detailPaused": "Resume from Firefox when ready",
		"downloads.detailQueued": "Waiting to start",
		"downloads.downloading": "Downloading",
		"downloads.failed": "Failed",
		"downloads.failedOne": "{count} recent failure",
		"downloads.failedOther": "{count} recent failures",
		"downloads.finished": "Finished",
		"downloads.finishedOne": "{count} download finished",
		"downloads.finishedOther": "{count} downloads finished",
		"downloads.idle": "Idle",
		"downloads.itemAria": "Download {index}: {label}",
		"downloads.itemAriaPercent": "Download {index}: {label}, {percent}%",
		"downloads.itemTitlePercent": "{label} · {percent}%",
		"downloads.itemsAria": "Current and recent download states",
		"downloads.loading": "Loading downloads",
		"downloads.moreAria": "More downloads are not shown",
		"downloads.none": "No active downloads",
		"downloads.panelAria": "Download progress",
		"downloads.paused": "Paused",
		"downloads.pausedOne": "{count} download paused",
		"downloads.pausedOther": "{count} downloads paused",
		"downloads.progressDeterminate": "Overall download progress: {percent}%",
		"downloads.progressUnknown": "Overall download progress: unknown total size",
		"downloads.queued": "Queued",
		"downloads.queuedOne": "{count} download queued",
		"downloads.queuedOther": "{count} downloads queued",
		"nav.back": "Back",
		"nav.customizeAria": "Customize Fennevia shell",
		"nav.customizeTitle": "Customize Fennevia",
		"nav.extensions": "Extensions",
		"nav.firefoxMenu": "Firefox menu",
		"nav.forward": "Forward",
		"nav.home": "Home",
		"nav.keyboardShortcut": "Keyboard shortcut",
		"nav.openAddress": "Open address and search",
		"nav.openTrust": "Open Firefox site trust. Connection: {connection}. Protection: {protection}",
		"nav.private": "Private",
		"nav.reload": "Reload",
		"nav.settings": "Settings",
		"nav.stop": "Stop",
		"panelContext.aria": "{edge} actions",
		"panelContext.customizeFennevia": "Customize Fennevia",
		"panelContext.customizeFirefox": "Customize Firefox toolbar",
		"panelContext.nativeToolbar": "Show original Firefox toolbar",
		"panelContext.newTab": "New tab",
		"panelContext.openDownloads": "Open Firefox Downloads",
		"panelContext.settings": "Firefox settings",
		"permission.blocked.autoplay": "Autoplay blocked",
		"permission.blocked.camera": "Camera blocked",
		"permission.blocked.canvas": "Canvas access blocked",
		"permission.blocked.install": "Add-on install blocked",
		"permission.blocked.local-network": "Local network blocked",
		"permission.blocked.location": "Location blocked",
		"permission.blocked.loopback-network": "Loopback network access blocked",
		"permission.blocked.microphone": "Microphone blocked",
		"permission.blocked.midi": "MIDI blocked",
		"permission.blocked.notifications": "Notifications blocked",
		"permission.blocked.persistent-storage": "Persistent storage blocked",
		"permission.blocked.popups": "Pop-up or redirect blocked",
		"permission.blocked.screen": "Screen sharing blocked",
		"permission.blocked.serial": "Serial device blocked",
		"permission.blocked.xr": "XR access blocked",
		"permission.indicatorsAria": "Firefox permission indicators",
		"permission.sharing.location": "Location in use",
		"permission.sharing.media": "Camera, microphone, or screen in use",
		"permission.sharing.serial": "Serial device in use",
		"permission.sharing.xr": "XR device in use",
		"permission.site.badgeActive": "In use",
		"permission.site.badgeIdle": "Permissions",
		"permission.site.badgeUnavailable": "Permissions —",
		"permission.site.labelActive": "Firefox reports an active site capability",
		"permission.site.labelBlocked": "Firefox is blocking one or more site capabilities",
		"permission.site.labelGranted": "Firefox has site-specific permissions for this page",
		"permission.site.labelNone": "No site permission indicator is active",
		"permission.site.labelUnavailable": "Site permission information is not available for this page",
		"protection.blocking.badge": "ETP",
		"protection.blocking.label": "Enhanced Tracking Protection is blocking known trackers",
		"protection.detected.badge": "ETP",
		"protection.detected.label": "Trackers were detected but none are currently blocked",
		"protection.exception.badge": "ETP off",
		"protection.exception.label": "Enhanced Tracking Protection is disabled for this site",
		"protection.no-trackers-detected.badge": "ETP",
		"protection.no-trackers-detected.label": "No known trackers detected",
		"protection.unavailable.badge": "ETP —",
		"protection.unavailable.label": "Enhanced Tracking Protection is not available for this page",
		"trust.summary": "{connection} · {protection}",
		"surface.bottom": "Bottom panel",
		"surface.bookmarks": "Bookmarks",
		"surface.left": "Left panel",
		"surface.right": "Right panel",
		"surface.tabs": "Tabs",
		"surface.top": "Top panel",
		"tab.allowMedia": "Allow media for",
		"tab.attention": "Attention",
		"tab.cameraInUse": "Using camera",
		"tab.close": "Close",
		"tab.closeCount": "Close {count} tabs",
		"tab.closeTab": "Close tab",
		"tab.crashed": "Crashed",
		"tab.dragPreview": "Moving tab",
		"tab.indexOf": "{index} of {total}",
		"tab.loading": "Loading",
		"tab.mediaBlocked": "Media blocked",
		"tab.microphoneInUse": "Using microphone",
		"tab.mute": "Mute",
		"tab.muted": "Muted",
		"tab.newTab": "New tab",
		"tab.newTabAria": "Open new tab",
		"tab.openCount": "{count} open tabs",
		"tab.openHeading": "Open tabs",
		"tab.pin": "Pin",
		"tab.pinTab": "Pin tab",
		"tab.pinned": "Pinned",
		"tab.pinnedCount": "Pinned tabs ({count})",
		"tab.pip": "Picture in picture",
		"tab.playing": "Playing",
		"tab.reordered": "Moved {title} to position {index} of {total}",
		"tab.screenSharing": "Sharing screen",
		"tab.unmute": "Unmute",
		"tab.unpin": "Unpin",
		"tab.unpinTab": "Unpin tab",
		"tab.untitled": "Untitled tab",
		"widget.row": "Row",
		"widget.column": "Column",
		"widget.center": "Center",
		"widget.expanded": "Expanded",
		"widget.padding": "Padding",
		"widget.addressLauncher": "Address launcher",
		"widget.downloadStatus": "Download status",
		"widget.privateIndicator": "Private browsing",
		"widget.tabs": "Tabs",
		"widget.trust": "Site trust",
		"widget.flexibleSpace": "Flexible space",
		"widget.separator": "Separator",
		"widget.showBookmarks": "Show bookmarks panel",
		"widget.showBookmarksUnavailable": "Place Bookmarks in an enabled panel to use this button.",
		"widget.showDownloads": "Open Firefox downloads",
		"widget.showTranslate": "Translate this page",
		"widget.space": "Space",
		"widget.toolbarItem": "Toolbar item",
		"widget.unavailableSuffix": "{label} (unavailable)",
		"window.close": "Close",
		"window.maximize": "Maximize",
		"window.minimize": "Minimize",
		"window.restore": "Restore"
	},
	"zh-Hant": {
		"customize.tab.extensions": "本機擴充套件",
		"localExtensions.heading": "本機擴充套件",
		"localExtensions.help": "匯入 Firefox 相容的資料夾或 XPI／ZIP，重啟後自動恢復。Fennevia 會保存副本；已簽章套件可使用 Firefox 原生安裝。",
		"localExtensions.addFile": "加入檔案…",
		"localExtensions.addFolder": "加入資料夾…",
		"localExtensions.addEnable": "加入並啟用",
		"localExtensions.disableAll": "全部停用",
		"localExtensions.empty": "尚未加入本機擴充套件。",
		"localExtensions.enable": "啟用／重試",
		"localExtensions.disable": "停用",
		"localExtensions.reload": "重新載入",
		"localExtensions.updateFile": "從檔案更新…",
		"localExtensions.updateFolder": "從資料夾更新…",
		"localExtensions.update": "更新並啟用",
		"localExtensions.remove": "移除",
		"localExtensions.cancel": "取消",
		"localExtensions.version": "版本：",
		"localExtensions.confirmHelp": "請只加入你信任作者的擴充套件。這份副本會立即執行，並在之後重啟時透過 Firefox 暫時安裝機制恢復；此流程沒有一般簽章安裝提示。請避免同時透過其他工具安裝同一套件。",
		"localExtensions.removeHelp": "要移除受管副本並停止自動恢復嗎？Firefox 可能清除這個套件的設定與權限。原下載檔會保留。",
		"localExtensions.required": "要求的存取權限與資料宣告",
		"localExtensions.optional": "之後可要求的權限（不在此授予）",
		"localExtensions.none": "沒有宣告。",
		"localExtensions.site": "網站：",
		"localExtensions.data": "資料宣告：",
		"localExtensions.otherPermission": "權限：",
		"localExtensions.native": "Firefox 擴充套件管理",
		"localExtensions.debugging": "Firefox 除錯",
		"localExtensions.working": "處理中…",
		"localExtensions.starting": "正在讀取本機擴充套件設定…",
		"localExtensions.unavailable": "此視窗目前無法管理本機擴充套件，請使用 Firefox 原生工具。",
		"localExtensions.private": "請從一般視窗管理本機擴充套件。",
		"localExtensions.recovery": "無法安全讀取登錄資料，已停止自動載入並保留原資料。",
		"localExtensions.done": "已完成。",
		"localExtensions.cancelled": "已取消。",
		"localExtensions.busy": "另一項套件操作正在進行，請完成後再試。",
		"localExtensions.invalid": "請選擇根目錄包含 manifest.json 的有效 Firefox 擴充套件。",
		"localExtensions.unsupported-location": "請將來源移至 Windows 系統磁碟上的一般資料夾。目前不支援網路磁碟、連結與其他磁碟。",
		"localExtensions.too-large": "套件超過匯入上限，請參閱本機擴充套件說明。",
		"localExtensions.missing-id": "這個套件需要作者提供固定 Firefox ID 才能持續使用，請向作者取得 Firefox 版本。",
		"localExtensions.incompatible": "Firefox 無法接受此套件，請向作者取得相容版本。",
		"localExtensions.conflict": "另一個安裝使用相同套件 ID。已停止自動載入，請到 Firefox 管理衝突。",
		"localExtensions.changed": "套件或已保存設定已變更，請重新選取來源並確認。",
		"localExtensions.corrupt": "受管副本遺失或已變更，請選取有效來源更新。",
		"localExtensions.failed": "操作失敗，請檢查 Firefox 擴充套件工具後重試。",
		"localExtensions.partial": "操作僅部分完成，部分套件可能仍在執行。請檢查 Firefox 擴充套件管理員後重試。",
		"localExtensions.interrupted": "先前載入未完成，將等待明確重試。",
		"localExtensions.state.disabled": "已停用",
		"localExtensions.state.waiting": "等待啟動",
		"localExtensions.state.loading": "載入中…",
		"localExtensions.state.loaded": "已載入",
		"localExtensions.state.conflict": "安裝衝突",
		"localExtensions.state.corrupt": "副本遺失或已變更",
		"localExtensions.state.failed": "載入失敗",
		"localExtensions.state.interrupted": "先前載入未完成，需手動重試",
		"localExtensions.permission.storage": "儲存擴充套件資料",
		"localExtensions.permission.tabs": "讀取瀏覽器分頁資訊",
		"localExtensions.permission.bookmarks": "讀取及修改書籤",
		"localExtensions.permission.history": "讀取及修改瀏覽紀錄",
		"localExtensions.permission.downloads": "管理下載",
		"localExtensions.permission.cookies": "存取網站 Cookie",
		"localExtensions.permission.webRequest": "觀察網路請求",
		"localExtensions.permission.webRequestBlocking": "阻擋或修改網路請求",
		"localExtensions.permission.scripting": "在獲准網站執行腳本",
		"localExtensions.permission.nativeMessaging": "與已安裝的原生應用程式通訊",
		"localExtensions.permission.clipboardRead": "讀取剪貼簿內容",
		"localExtensions.permission.clipboardWrite": "寫入剪貼簿",
		"localExtensions.permission.declarativeNetRequest": "使用規則篩選網路請求",
		"localExtensions.permission.privacy": "修改瀏覽器隱私設定",
		"localExtensions.permission.proxy": "控制代理伺服器設定",
		"address.close": "關閉",
		"address.closeAria": "關閉網址與搜尋",
		"address.empty": "請輸入網址或搜尋。",
		"address.enterHint": "Enter 開啟 · Escape 取消",
		"address.fieldLabel": "輸入網址或搜尋",
		"address.firefoxControls": "Firefox 控制",
		"address.loading": "目前頁面正在載入。",
		"address.nativeAccess": "開啟 Firefox 網址列",
		"address.openSitePermissions": "開啟 Firefox 網站權限。{label}",
		"address.openTrust": "開啟 Firefox 網站信任。連線：{connection}。保護：{protection}",
		"address.placeholder": "搜尋或輸入網址",
		"address.privateBrowsing": "隱私瀏覽",
		"address.productName": "Fennevia",
		"address.statusSitePermissions": "網站權限",
		"address.statusTrust": "網站信任",
		"address.submitting": "正在以 Firefox 開啟…",
		"address.submissionFailed": "Firefox 無法開啟此項目。原生控制項仍可使用。",
		"address.title": "網址與搜尋",
		"address.tooLong": "請將網址或搜尋控制在 {max} 個字元以內。",
		"address.unsafeScheme": "不會在此開啟可執行的網址配置。",
		"suggestions.count": "有 {count} 個 Firefox 建議可用。",
		"suggestions.empty": "Firefox 找不到建議。",
		"suggestions.failed": "Firefox 建議目前無法使用。按 Enter 仍可開啟輸入內容。",
		"suggestions.heuristicBadge": "最佳結果",
		"suggestions.listAria": "Firefox 網址列建議",
		"suggestions.loading": "正在向 Firefox 取得建議…",
		"suggestions.nativeBadge": "在 Firefox 開啟",
		"suggestions.nativeResult": "在完整 Firefox 網址列中繼續",
		"suggestions.source.actions": "Firefox 動作",
		"suggestions.source.addon": "擴充功能",
		"suggestions.source.bookmarks": "書籤",
		"suggestions.source.history": "瀏覽紀錄",
		"suggestions.source.other-local": "Firefox",
		"suggestions.source.other-network": "Firefox 服務",
		"suggestions.source.search": "搜尋",
		"suggestions.source.tabs": "已開啟分頁",
		"suggestions.source.unknown": "Firefox 結果",
		"bookmarks.collapseLimit": "請先收合一個資料夾，再開啟另一個深層分支。",
		"bookmarks.collapseFolder": "收合資料夾",
		"bookmarks.contextMenuAria": "書籤操作",
		"bookmarks.emptyFolder": "這裡沒有書籤。",
		"bookmarks.error": "書籤無法使用。原生 Firefox 工具仍可使用。",
		"bookmarks.folderChanged": "此資料夾已變更或被移除。",
		"bookmarks.folderLoadError": "無法載入此資料夾。",
		"bookmarks.folderPages": "資料夾分頁",
		"bookmarks.expandFolder": "展開資料夾",
		"bookmarks.listAria": "所選位置中的書籤",
		"bookmarks.loading": "正在載入書籤位置…",
		"bookmarks.loadingShort": "載入中…",
		"bookmarks.locationTitle": "書籤位置",
		"bookmarks.manage": "管理書籤",
		"bookmarks.next": "下一頁",
		"bookmarks.openFailed": "Firefox 無法開啟該書籤。",
		"bookmarks.openCurrent": "開啟",
		"bookmarks.openNewTab": "在新分頁開啟",
		"bookmarks.openNewTabAria": "在新分頁開啟 {title}",
		"bookmarks.pageRange": "{start}–{end} / 共 {total}",
		"bookmarks.panelAria": "書籤",
		"bookmarks.previous": "上一頁",
		"bookmarks.retry": "重試",
		"bookmarks.separator": "分隔線",
		"bookmarks.stale": "該書籤已移除或變更。清單正在重新整理。",
		"bookmarks.unsupported": "不會在此開啟可執行或資料類型的書籤連結。",
		"bookmarks.untitledBookmark": "未命名書籤",
		"bookmarks.untitledFolder": "未命名資料夾",
		"chrome.host.bottom": "Fennevia 底部面板",
		"chrome.host.frame": "Fennevia 浮動瀏覽器介面",
		"chrome.host.left": "Fennevia 左側面板",
		"chrome.host.overlay": "Fennevia 網址與搜尋彈出層",
		"chrome.host.right": "Fennevia 右側面板",
		"chrome.host.top": "Fennevia 頂部面板",
		"connection.associated.badge": "關聯",
		"connection.associated.label": "安全性屬於關聯頁面",
		"connection.certificate-error.badge": "憑證",
		"connection.certificate-error.label": "憑證錯誤",
		"connection.extension.badge": "擴充功能",
		"connection.extension.label": "擴充功能頁面",
		"connection.https-only-error.badge": "HTTPS",
		"connection.https-only-error.label": "僅 HTTPS 模式無法建立安全連線",
		"connection.internal.badge": "Firefox",
		"connection.internal.label": "安全的 Firefox 頁面",
		"connection.local.badge": "本機",
		"connection.local.label": "本機或可能可信的資源",
		"connection.network-error.badge": "錯誤",
		"connection.network-error.label": "網路錯誤頁面",
		"connection.not-secure.badge": "HTTP",
		"connection.not-secure.label": "連線不安全",
		"connection.secure.badge": "HTTPS",
		"connection.secure.label": "安全連線",
		"connection.secure-certificate-override.badge": "HTTPS",
		"connection.secure-certificate-override.label": "使用憑證例外的安全連線",
		"connection.secure-qualified-certificate.badge": "HTTPS",
		"connection.secure-qualified-certificate.label": "具合格網站憑證的安全連線",
		"connection.secure-verified-organization.badge": "HTTPS",
		"connection.secure-verified-organization.label": "具已驗證組織資訊的安全連線",
		"connection.unavailable.badge": "資訊",
		"connection.unavailable.label": "無法取得連線資訊",
		"customize.addWidgetAria": "將 {label} 加到{zone}面板",
		"customize.addToPanel": "將元件加入",
		"customize.autoHideDelay": "移入網頁後隱藏",
		"customize.autoHideDelayHelp": "指標從面板移入網頁內容或 Firefox 視窗內其他區域後，面板繼續顯示的時間。",
		"customize.bottomPanel": "啟用底部面板",
		"customize.bottomProgressLight": "底部光條",
		"customize.changeToColumn": "將橫列改為直欄",
		"customize.changeToRow": "將直欄改為橫列",
		"customize.containerPadding": "內容內距",
		"customize.containerPaddingChanged": "已將{label}的內容內距改為「{padding}」。",
		"customize.containerPaddingFor": "{label}的內容內距",
		"customize.containerPaddingNone": "無",
		"customize.containerPaddingStandard": "標準",
		"customize.closeAria": "關閉自訂面板",
		"customize.closeWidgetInspector": "關閉元件設定",
		"customize.colorAccent": "強調色",
		"customize.colorBorder": "邊框顏色",
		"customize.colorCustomAria": "自訂{label}顏色",
		"customize.colorDefaultAria": "預設{label}",
		"customize.colorDefaultTitle": "預設",
		"customize.colorLabelAria": "{label} {color}",
		"customize.colorPanel": "面板背景",
		"customize.colorSwatchCustom": "自訂顏色",
		"customize.colorText": "文字顏色",
		"customize.colorWindow": "視窗背景",
		"customize.columnDropArea": "直欄放置區",
		"customize.cleanPanels": "清空所有面板",
		"customize.settings.heading": "設定備份",
		"customize.settings.help": "以 JSON 檔案儲存或還原 Fennevia 的布局、面板、外觀與互動設定，不包含瀏覽資料。",
		"customize.settings.export": "匯出設定",
		"customize.settings.import": "匯入設定",
		"customize.settings.confirmTitle": "要取代 Fennevia 設定嗎？",
		"customize.settings.confirmDescription": "此檔案包含 {count} 個 widget 的布局，以及面板、外觀與互動設定。匯入後會取代目前的 Fennevia 設定。",
		"customize.settings.missing": "此處有 {count} 個 Firefox 工具按鈕尚不可用，仍會保留其位置；匯入不會安裝擴充套件。",
		"customize.settings.cancel": "取消",
		"customize.settings.apply": "取代設定",
		"customize.settings.working": "處理中…",
		"customize.settings.exported": "設定已匯出。",
		"customize.settings.imported": "設定已匯入。",
		"customize.settings.cancelled": "已取消，設定未變更。",
		"customize.settings.invalid": "此檔案不是有效的 Fennevia 設定備份，設定未變更。",
		"customize.settings.unsupported": "尚不支援此備份的格式版本，設定未變更。",
		"customize.settings.too-large": "設定檔超過 64 KiB 大小限制，設定未變更。",
		"customize.settings.unavailable": "此視窗目前無法使用設定匯入／匯出。",
		"customize.settings.busy": "另一個設定匯入／匯出作業仍在進行。",
		"customize.settings.changed": "開啟檔案期間，設定已被變更。請重新匯入檔案以再次確認。",
		"customize.settings.failed": "無法完成此作業，原有的 Fennevia 設定已保留。",
		"customize.cleanPanelsCancel": "取消",
		"customize.cleanPanelsConfirm": "確認清空",
		"customize.cleanPanelsConfirmDescription": "這會移除四個面板中的所有元件、Row、Column、包裝元件與空白。自訂按鈕會保留在頂部面板，面板設定不會變更。",
		"customize.cleanPanelsConfirmTitle": "要清空所有面板嗎？",
		"customize.density": "密度",
		"customize.density.comfortable": "寬鬆",
		"customize.density.compact": "緊湊",
		"customize.density.cozy": "適中",
		"customize.dragCompleted": "已將{label}移到{zone}面板。",
		"customize.dragDestination": "將{label}移到{zone}面板第 {position} 個位置。",
		"customize.editFailed": "無法套用該變更。版面可能剛改變，請再試一次。",
		"customize.editNodeWithHint": "設定{label}。按 Enter 開啟元件設定。",
		"customize.required": "必須在已啟用的面板中保留「自訂」元件。",
		"customize.edgeTriggerSize": "邊緣觸發區",
		"customize.edgeTriggerSizeHelp": "隱形邊緣目標的寬度。數值越大越容易觸發，但會覆蓋較多網頁邊緣。",
		"customize.emptyPalette": "所有可用元件都已放置。將元件拖到這裡可從面板移除。",
		"customize.emptyPanelDrop": "將元件拖到這裡，或選取此面板作為鍵盤新增目標",
		"customize.emptyPanelSelected": "此面板現在是鍵盤新增目標。",
		"customize.followingFirefox": "Fennevia 預設版面",
		"customize.guide.bottomRecipeAria": "底部橫列依序包含延展、置中與下載狀態。",
		"customize.guide.bottomRecipeDescription": "延展會填滿底部橫列，置中則讓下載狀態保持在中央。",
		"customize.guide.bottomRecipeTitle": "置中的底部狀態",
		"customize.guide.centerDescription": "將一個子元件放在所得空間的中央。若要讓子元件在剩餘區域中央顯示，可在外層再加延展。",
		"customize.guide.columnDescription": "由上到下排列子元件，並讓主要功能採用垂直呈現方式。",
		"customize.guide.companionsDescription": "較寬的方塊是功能本身，旁邊較小的方塊則是常與它搭配的操作；兩者仍可各自獨立放置。",
		"customize.guide.companionsTitle": "主要功能與伴隨操作",
		"customize.guide.controls": "控制項",
		"customize.guide.editingAdd": "點選或按 Enter／空白鍵可附加元件；需要精確的巢狀位置時再使用拖曳。",
		"customize.guide.editingChoose": "先在「元件」中選擇目標面板，或將焦點移到邊緣面板以指定目標。",
		"customize.guide.editingInspect": "選取已放置的元件，再用浮動檢查器移動、包裝、切換方向、變更樣式或移除。",
		"customize.guide.editingRecover": "使用「重設版面」還原 Fennevia 預設；「清空所有面板」則是另一個最小版面操作。",
		"customize.guide.editingTitle": "清楚地新增與編輯",
		"customize.guide.edgesIntro": "每個邊緣已經提供第一層排列方式，通常可直接加入元件，不必先建立巢狀橫列或直欄。",
		"customize.guide.edgesTitle": "每個邊緣都有預設方向",
		"customize.guide.expandedDescription": "讓一個子元件取得父層橫列或直欄的剩餘空間。網址列、分頁、書籤與下載狀態通常會搭配它使用。",
		"customize.guide.flexibleSpaceDescription": "以可延展的空白吃掉剩餘空間，並將後面的同層元件推向另一端。",
		"customize.guide.horizontalEdges": "頂部與底部・橫列",
		"customize.guide.horizontalEdgesDescription": "子元件由左到右排列。將唯一需要變寬的元件包在「延展」中。",
		"customize.guide.intro": "Fennevia 版面是有順序的排列流程，不是任意座標畫布。先用橫列或直欄決定方向，只在子元件需要尺寸、置中或內距時加入包裝元件。",
		"customize.guide.kicker": "版面基礎",
		"customize.guide.layoutWidgetsIntro": "版面元件只負責排列其他元件，不會建立新的瀏覽器功能或另一個邊緣面板。",
		"customize.guide.layoutWidgetsTitle": "各種版面元件的用途",
		"customize.guide.paddingDescription": "在單一子元件四周加入一致的 Fennevia 內距，不會儲存自訂像素值。",
		"customize.guide.recipesIntro": "以下組合與預設版面使用相同的尺寸邏輯。",
		"customize.guide.recipesTitle": "三個實用組合",
		"customize.guide.rowDescription": "由左到右排列子元件，並讓主要功能採用水平呈現方式。",
		"customize.guide.separatorDescription": "在相鄰群組之間畫出分隔線，但不會取得剩餘空間。",
		"customize.guide.sideRecipeAria": "側邊直欄包含新增分頁，接著是包在延展中的分頁。",
		"customize.guide.sideRecipeDescription": "新增分頁維持原始大小，延展則讓分頁清單使用剩餘高度。",
		"customize.guide.sideRecipeTitle": "填滿高度的側邊分頁",
		"customize.guide.spaceDescription": "加入固定大小的空白；若空白需要自動延展，請改用彈性空白。",
		"customize.guide.title": "建立行為可預期的版面",
		"customize.guide.tools": "工具",
		"customize.guide.topRecipeAria": "頂部橫列包含控制項、包在延展中的網址列，以及工具。",
		"customize.guide.topRecipeDescription": "控制項與工具維持緊湊，延展則讓網址列取得剩餘寬度。",
		"customize.guide.topRecipeTitle": "可延展的頂部列",
		"customize.guide.verticalEdges": "左側與右側・直欄",
		"customize.guide.verticalEdgesDescription": "子元件由上到下排列。將唯一需要變高的元件包在「延展」中。",
		"customize.interaction": "互動",
		"customize.interactionHelp": "這些設定會套用到四個邊緣面板。面板取得焦點、經鍵盤開啟或有彈出面板時，將一律保持顯示。",
		"customize.labelAccent": "強調",
		"customize.labelBlur": "模糊",
		"customize.labelBorder": "邊框",
		"customize.labelCorners": "圓角",
		"customize.labelMotion": "動畫",
		"customize.labelOpacity": "不透明度",
		"customize.labelPanels": "面板",
		"customize.labelSaturate": "飽和",
		"customize.labelShadow": "陰影",
		"customize.labelSize": "大小",
		"customize.labelType": "文字",
		"customize.labelWindow": "視窗",
		"customize.layoutResetRequired": "已儲存的舊版面超過轉換上限，目前顯示預設版面。選擇「重設版面」會捨棄舊版面，並恢復編輯及設定匯入與匯出。",
		"customize.layoutCustomized": "你的 Fennevia 版面",
		"customize.multiplePlacements": "允許相容元件出現在多個位置",
		"customize.multiplePlacementsHelp": "視窗控制與其他相容動作可重複放置；分頁、書籤、下載狀態、網址啟動器、隱私指示與自訂按鈕仍為單一實例。Row、Column、置中、延展、內距、分隔線、空白與彈性空白永遠可重複。",
		"customize.moveAfter": "向後移動",
		"customize.moveBefore": "向前移動",
		"customize.moveIntoPrevious": "移入前一個版面群組",
		"customize.moveOut": "移出容器",
		"customize.nodeSelected": "已選取{label}以編輯版面。",
		"customize.nodeSelectionCleared": "已清除版面選取。",
		"customize.paletteAria": "可用元件",
		"customize.paletteCategoriesAria": "元件分類",
		"customize.paletteCategoryAll": "全部",
		"customize.paletteCategoryBrowser": "Fennevia",
		"customize.paletteCategoryFeature": "主要功能",
		"customize.paletteCategoryFirefox": "Firefox",
		"customize.paletteCategoryLayout": "版面",
		"customize.paletteDestination": "點選會加入{zone}面板",
		"customize.paletteFilterCount": "顯示 {count} 個元件",
		"customize.paletteNoResults": "沒有符合此搜尋與分類的元件。",
		"customize.paletteSearch": "搜尋元件",
		"customize.paletteSearchPlaceholder": "搜尋可用元件",
		"customize.panelAria": "自訂 Fennevia 介面",
		"customize.panelDodge.multipleDynamic": "多面板・動態避讓",
		"customize.panelDodge.multipleReserved": "多面板・固定保留邊緣空間",
		"customize.panelDodge.singleDynamic": "單一面板・動態避讓",
		"customize.panelDodge.singleReserved": "單一面板・固定保留邊緣空間",
		"customize.panelDodgeHelp": "動態避讓只避開目前顯示的相鄰面板；固定保留會持續為已啟用的相鄰面板留空。兩種單一面板模式仍會在新增分頁時短暫顯示分頁列。",
		"customize.panelDodgeMode": "面板顯示與避讓方式",
		"customize.panelLayoutAria": "{zone}面板版面",
		"customize.allowCompactWindow": "允許小於 Firefox 官方下限的視窗尺寸",
		"customize.allowCompactWindowHelp": "Firefox 通常不允許視窗小於官方 chrome 下限。開啟後，Fennevia 啟用期間可以縮得更小。標題列按鈕與部分介面可能被裁切。作業系統仍會保留自己的下限。",
		"customize.panels": "面板與進度光條",
		"customize.panelsHelp": "啟用可選的左側、右側與底部面板，指定上下光條要顯示的狀態，或允許小於 Firefox 官方下限的視窗。頂部面板會永遠保持啟用。",
		"customize.progressLight.downloads": "下載進度",
		"customize.progressLight.loading": "網頁載入",
		"customize.progressLight.off": "關閉",
		"customize.resetLayout": "重設版面",
		"customize.resetPanels": "重設面板與光條",
		"customize.resetStyle": "重設外觀與互動",
		"customize.removeNode": "從版面移除",
		"customize.rowDropArea": "橫列放置區",
		"customize.shortcutHintDuration": "快速鍵提示",
		"customize.shortcutHintDurationHelp": "邊緣面板開啟時，鍵盤快速鍵提示要顯示多久。設為 0 可完全隱藏提示。",
		"customize.shortcutHintOff": "不顯示",
		"customize.leftPanel": "啟用左側面板",
		"customize.rightPanel": "啟用右側面板",
		"customize.style": "外觀",
		"customize.tab.appearance": "外觀",
		"customize.tab.guide": "指南",
		"customize.tab.interaction": "互動",
		"customize.tab.panels": "面板",
		"customize.tab.widgets": "元件",
		"customize.tabsAria": "自訂區段",
		"customize.styleBlur": "玻璃模糊",
		"customize.styleFontSize": "字型大小",
		"customize.styleMotion": "動畫時長",
		"customize.styleOpacity": "表面不透明度",
		"customize.styleRadius": "圓角半徑",
		"customize.styleSaturation": "玻璃飽和度",
		"customize.styleShadow": "陰影強度",
		"customize.temporaryRevealDuration": "暫時顯示",
		"customize.temporaryRevealDurationHelp": "「顯示書籤」等動作在沒有其他保持狀態時，讓面板顯示多久。",
		"customize.topProgressLight": "頂部光條",
		"customize.theme": "主題",
		"customize.theme.auto": "自動",
		"customize.theme.dark": "深色",
		"customize.theme.light": "淺色",
		"customize.windowLeaveHideDelay": "離開視窗後隱藏",
		"customize.windowLeaveHideDelayHelp": "指標離開 Firefox 視窗後，面板繼續顯示的時間。",
		"customize.widgetStyle": "樣式",
		"customize.widgetStyleAddressOnly": "僅網址列",
		"customize.widgetStyleChanged": "已將{label}樣式改為「{style}」。",
		"customize.widgetStyleFor": "{label}的樣式",
		"customize.widgetStyleTabsOnly": "僅分頁",
		"customize.widgetStyleWithNewTab": "分頁與新增分頁按鈕",
		"customize.widgetStyleWithSiteStatus": "網址列與網站狀態",
		"customize.widgetWorkflow": "先選擇目標面板，再點選元件將它附加到末端，或拖曳到精確位置。選取已放置的元件可開啟版面檢查器。",
		"customize.widgetInspectorAria": "{label}的設定",
		"customize.widgetInspectorToolbar": "{label}的版面操作",
		"customize.wrapperDropArea": "{label}放置區",
		"customize.title": "自訂 Fennevia",
		"customize.unavailable": "此視窗無法自訂。固定的 Fennevia 控制項與原生 Firefox 自訂模式仍可使用。",
		"customize.zone.bottom": "底部",
		"customize.zone.left": "左側",
		"customize.zone.right": "右側",
		"customize.zone.top": "頂部",
		"downloads.activeOne": "{count} 個下載進行中",
		"downloads.activeOther": "{count} 個下載進行中",
		"downloads.canceled": "已取消",
		"downloads.canceledOne": "{count} 個下載已取消",
		"downloads.canceledOther": "{count} 個下載已取消",
		"downloads.detailCanceled": "目前沒有傳輸",
		"downloads.detailFailed": "請使用 Firefox 下載管理查看詳細資料",
		"downloads.detailFinished": "目前沒有傳輸",
		"downloads.detailIdle": "有需要時才會顯示此面板",
		"downloads.detailIndeterminate": "尚不知道總大小",
		"downloads.detailLoading": "正在等待原生清單",
		"downloads.detailOverall": "整體 {percent}%",
		"downloads.detailPaused": "就緒後請從 Firefox 繼續",
		"downloads.detailQueued": "等待開始",
		"downloads.downloading": "下載中",
		"downloads.failed": "失敗",
		"downloads.failedOne": "{count} 個最近失敗",
		"downloads.failedOther": "{count} 個最近失敗",
		"downloads.finished": "已完成",
		"downloads.finishedOne": "{count} 個下載已完成",
		"downloads.finishedOther": "{count} 個下載已完成",
		"downloads.idle": "閒置",
		"downloads.itemAria": "下載 {index}：{label}",
		"downloads.itemAriaPercent": "下載 {index}：{label}，{percent}%",
		"downloads.itemTitlePercent": "{label} · {percent}%",
		"downloads.itemsAria": "目前與最近的下載狀態",
		"downloads.loading": "正在載入下載",
		"downloads.moreAria": "還有下載未顯示",
		"downloads.none": "沒有進行中的下載",
		"downloads.panelAria": "下載進度",
		"downloads.paused": "已暫停",
		"downloads.pausedOne": "{count} 個下載已暫停",
		"downloads.pausedOther": "{count} 個下載已暫停",
		"downloads.progressDeterminate": "整體下載進度：{percent}%",
		"downloads.progressUnknown": "整體下載進度：總大小未知",
		"downloads.queued": "佇列中",
		"downloads.queuedOne": "{count} 個下載在佇列中",
		"downloads.queuedOther": "{count} 個下載在佇列中",
		"nav.back": "上一頁",
		"nav.customizeAria": "自訂 Fennevia 介面",
		"nav.customizeTitle": "自訂 Fennevia",
		"nav.extensions": "擴充功能",
		"nav.firefoxMenu": "Firefox 選單",
		"nav.forward": "下一頁",
		"nav.home": "首頁",
		"nav.keyboardShortcut": "鍵盤快速鍵",
		"nav.openAddress": "開啟網址與搜尋",
		"nav.openTrust": "開啟 Firefox 網站信任。連線：{connection}。保護：{protection}",
		"nav.private": "隱私",
		"nav.reload": "重新載入",
		"nav.settings": "設定",
		"nav.stop": "停止",
		"panelContext.aria": "{edge}操作",
		"panelContext.customizeFennevia": "自訂 Fennevia",
		"panelContext.customizeFirefox": "自訂 Firefox 工具列",
		"panelContext.nativeToolbar": "顯示原始 Firefox 工具列",
		"panelContext.newTab": "新增分頁",
		"panelContext.openDownloads": "開啟 Firefox 下載面板",
		"panelContext.settings": "Firefox 設定",
		"permission.blocked.autoplay": "已封鎖自動播放",
		"permission.blocked.camera": "已封鎖攝影機",
		"permission.blocked.canvas": "已封鎖畫布存取",
		"permission.blocked.install": "已封鎖附加元件安裝",
		"permission.blocked.local-network": "已封鎖本機網路",
		"permission.blocked.location": "已封鎖位置",
		"permission.blocked.loopback-network": "已封鎖回送網路存取",
		"permission.blocked.microphone": "已封鎖麥克風",
		"permission.blocked.midi": "已封鎖 MIDI",
		"permission.blocked.notifications": "已封鎖通知",
		"permission.blocked.persistent-storage": "已封鎖持續性儲存空間",
		"permission.blocked.popups": "已封鎖彈出式視窗或重新導向",
		"permission.blocked.screen": "已封鎖螢幕分享",
		"permission.blocked.serial": "已封鎖序列裝置",
		"permission.blocked.xr": "已封鎖 XR 存取",
		"permission.indicatorsAria": "Firefox 權限指示器",
		"permission.sharing.location": "正在使用位置",
		"permission.sharing.media": "正在使用攝影機、麥克風或螢幕",
		"permission.sharing.serial": "正在使用序列裝置",
		"permission.sharing.xr": "正在使用 XR 裝置",
		"permission.site.badgeActive": "使用中",
		"permission.site.badgeIdle": "權限",
		"permission.site.badgeUnavailable": "權限 —",
		"permission.site.labelActive": "Firefox 回報網站功能正在使用中",
		"permission.site.labelBlocked": "Firefox 正在封鎖一或多項網站功能",
		"permission.site.labelGranted": "Firefox 對此頁面具有網站專屬權限",
		"permission.site.labelNone": "目前沒有作用中的網站權限指示器",
		"permission.site.labelUnavailable": "此頁面無法取得網站權限資訊",
		"protection.blocking.badge": "ETP",
		"protection.blocking.label": "加強型追蹤保護正在封鎖已知追蹤器",
		"protection.detected.badge": "ETP",
		"protection.detected.label": "偵測到追蹤器，但目前未封鎖任何項目",
		"protection.exception.badge": "ETP 關閉",
		"protection.exception.label": "已為此網站停用加強型追蹤保護",
		"protection.no-trackers-detected.badge": "ETP",
		"protection.no-trackers-detected.label": "未偵測到已知追蹤器",
		"protection.unavailable.badge": "ETP —",
		"protection.unavailable.label": "此頁面無法使用加強型追蹤保護",
		"trust.summary": "{connection} · {protection}",
		"surface.bottom": "底部面板",
		"surface.bookmarks": "書籤",
		"surface.left": "左側面板",
		"surface.right": "右側面板",
		"surface.tabs": "分頁",
		"surface.top": "頂部面板",
		"tab.allowMedia": "允許媒體：",
		"tab.attention": "需要注意",
		"tab.cameraInUse": "正在使用相機",
		"tab.close": "關閉",
		"tab.closeCount": "關閉 {count} 個分頁",
		"tab.closeTab": "關閉分頁",
		"tab.crashed": "已崩潰",
		"tab.dragPreview": "正在移動分頁",
		"tab.indexOf": "第 {index} 個，共 {total} 個",
		"tab.loading": "載入中",
		"tab.mediaBlocked": "已封鎖媒體",
		"tab.microphoneInUse": "正在使用麥克風",
		"tab.mute": "靜音",
		"tab.muted": "已靜音",
		"tab.newTab": "新分頁",
		"tab.newTabAria": "開啟新分頁",
		"tab.openCount": "{count} 個開啟的分頁",
		"tab.openHeading": "開啟的分頁",
		"tab.pin": "釘選",
		"tab.pinTab": "釘選分頁",
		"tab.pinned": "已釘選",
		"tab.pinnedCount": "已釘選分頁（{count}）",
		"tab.pip": "子母畫面",
		"tab.playing": "播放中",
		"tab.reordered": "已將「{title}」移至第 {index} 個，共 {total} 個",
		"tab.screenSharing": "正在分享螢幕",
		"tab.unmute": "取消靜音",
		"tab.unpin": "取消釘選",
		"tab.unpinTab": "取消釘選分頁",
		"tab.untitled": "未命名分頁",
		"widget.row": "橫列",
		"widget.column": "直欄",
		"widget.center": "置中",
		"widget.expanded": "延展",
		"widget.padding": "內距",
		"widget.addressLauncher": "網址啟動器",
		"widget.downloadStatus": "下載狀態",
		"widget.privateIndicator": "隱私瀏覽",
		"widget.tabs": "分頁",
		"widget.trust": "網站信任狀態",
		"widget.flexibleSpace": "彈性空間",
		"widget.separator": "分隔線",
		"widget.showBookmarks": "顯示書籤面板",
		"widget.showBookmarksUnavailable": "請將書籤放在已啟用的面板，才能使用此按鈕。",
		"widget.showDownloads": "開啟 Firefox 下載",
		"widget.showTranslate": "翻譯此頁面",
		"widget.space": "空白",
		"widget.toolbarItem": "工具列項目",
		"widget.unavailableSuffix": "{label}（無法使用）",
		"window.close": "關閉",
		"window.maximize": "最大化",
		"window.minimize": "最小化",
		"window.restore": "還原"
	}
});
function Xn(e, t) {
	return t ? e.replace(/\{([A-Za-z][A-Za-z0-9]*)\}/gu, (e, n) => {
		let r = t[n];
		return r === void 0 ? e : String(r);
	}) : e;
}
function Zn(e, t, n) {
	return Xn((Yn[e] ?? Yn.en)[t] ?? Yn.en[t] ?? t, n);
}
// src/firefox/locale.ts
var Qn = "intl:app-locales-changed", $n = Object.freeze([
	"frame",
	"overlay",
	"top",
	"left",
	"right",
	"bottom"
]), er = Object.freeze({
	bottom: "chrome.host.bottom",
	frame: "chrome.host.frame",
	left: "chrome.host.left",
	overlay: "chrome.host.overlay",
	right: "chrome.host.right",
	top: "chrome.host.top"
}), tr = (e) => typeof e == "object" && !!e, nr = (e) => typeof e == "function", rr = (e) => {
	let t = e.Services;
	if (!tr(t)) return null;
	let n = t.locale;
	return tr(n) ? n : null;
}, ir = (e) => {
	let t = e.Services;
	if (!tr(t)) return null;
	let n = t.obs;
	return !tr(n) || !nr(n.addObserver) || !nr(n.removeObserver) ? null : n;
}, ar = Object.freeze([Object.freeze({
	isAvailable: (e) => e !== null,
	name: "locale.app-locale",
	read: (e) => rr(e),
	requirement: "optional",
	symbol: "window.Services.locale.appLocaleAsBCP47"
}), Object.freeze({
	isAvailable: (e) => e !== null,
	name: "locale.app-locales-observer",
	read: (e) => ir(e),
	requirement: "optional",
	symbol: "window.Services.obs.addObserver.removeObserver"
})]), or = (e) => Object.freeze(ar.map((t) => {
	let n = !1, r;
	try {
		n = t.isAvailable(t.read(e));
	} catch (e) {
		r = e;
	}
	return Object.freeze({
		...r === void 0 ? {} : { cause: r },
		snapshot: Object.freeze({
			available: n,
			name: t.name,
			requirement: t.requirement,
			symbol: t.symbol
		})
	});
})), sr = (e) => {
	let t = e.snapshot();
	return Object.freeze({
		buildId: t.buildId,
		firefoxVersion: t.firefoxVersion,
		windowKind: t.windowKind
	});
}, cr = (e, t, n, r, i) => new g({
	cause: i,
	code: t,
	context: sr(e),
	phase: n,
	symbol: r
}), lr = (e) => {
	let t = rr(e);
	if (!t) return "";
	try {
		let e = t.appLocaleAsBCP47;
		return typeof e == "string" ? e : "";
	} catch {
		return "";
	}
}, ur = (e) => Object.freeze({ id: Kn(lr(e)) }), dr = (e, t) => Zn(e, er[t]);
function fr({ boundary: e, onError: t, window: n }) {
	if (e.assertOwnsWindow(n), !tr(n)) throw cr(e, "FENNEVIA_FIREFOX_LOCALE_OPTIONS_INVALID", "firefox-locale-create", "window");
	let r = typeof t == "function" ? t : () => {}, i = n, a = !1, o = new Set(), s = !1, c = Object.freeze({ observe() {
		u();
	} }), l = () => {
		if (a || !i) throw cr(e, "FENNEVIA_FIREFOX_LOCALE_DISPOSED", "firefox-locale-access", "window");
		return i;
	}, u = () => {
		let t;
		try {
			t = ur(l());
		} catch (e) {
			r(e);
			return;
		}
		for (let n of Array.from(o)) try {
			n(t);
		} catch (t) {
			r(cr(e, "FENNEVIA_FIREFOX_LOCALE_SUBSCRIBER_FAILED", "firefox-locale-notify", "locale.subscribe", t));
		}
	}, d = () => {
		if (!s || !i) {
			s = !1;
			return;
		}
		let e = ir(i);
		if (e) try {
			Reflect.apply(e.removeObserver, e, [c, Qn]);
		} catch {}
		s = !1;
	}, f = ir(n);
	if (f) try {
		Reflect.apply(f.addObserver, f, [c, Qn]), s = !0;
	} catch (t) {
		r(cr(e, "FENNEVIA_FIREFOX_LOCALE_SUBSCRIBE_FAILED", "firefox-locale-subscribe", "window.Services.obs.addObserver", t));
	}
	let p = Object.freeze({
		snapshot() {
			return qn(ur(l()));
		},
		subscribe(t) {
			if (typeof t != "function") throw cr(e, "FENNEVIA_FIREFOX_LOCALE_LISTENER_INVALID", "firefox-locale-subscribe", "locale.subscribe");
			return l(), o.add(t), () => o.delete(t);
		}
	});
	return Object.freeze({
		assertRequiredCapabilities() {
			let t = or(l()), n = t.find((e) => e.snapshot.requirement === "required" && !e.snapshot.available);
			if (n) throw cr(e, "FENNEVIA_FIREFOX_LOCALE_CAPABILITY_MISSING", "firefox-locale-capability", n.snapshot.symbol, n.cause);
			return Object.freeze(t.map((e) => e.snapshot));
		},
		dispose() {
			return !a && (a = !0, d(), i = null, o.clear(), !0);
		},
		locale: p,
		snapshot() {
			return Object.freeze({ disposed: a });
		}
	});
}
// src/app/local-extensions.ts
var pr = [
	"disabled",
	"waiting",
	"loading",
	"loaded",
	"conflict",
	"corrupt",
	"failed",
	"interrupted"
], mr = [
	"done",
	"cancelled",
	"busy",
	"unavailable",
	"invalid",
	"unsupported-location",
	"too-large",
	"missing-id",
	"incompatible",
	"conflict",
	"changed",
	"corrupt",
	"failed",
	"partial",
	"interrupted"
];
function hr(e) {
	let t = () => {
		throw Error("FENNEVIA_LOCAL_EXTENSION_REQUEST_INVALID");
	};
	if (!e || typeof e != "object") return t();
	let n = (e) => typeof e == "string" && /^[a-z0-9-]{1,80}$/u.test(e) ? e : t();
	return e.type === "prepare" ? !["file", "folder"].includes(e.source) || typeof e.title != "string" || e.title.length > 120 || !e.title.trim() ? t() : {
		type: "prepare",
		source: e.source,
		title: e.title,
		...e.token === void 0 ? {} : { token: n(e.token) }
	} : [
		"confirm",
		"enable",
		"disable",
		"reload",
		"remove"
	].includes(e.type) ? {
		type: e.type,
		token: n("token" in e ? e.token : null)
	} : [
		"cancel",
		"disable-all",
		"open-addons",
		"open-debugging"
	].includes(e.type) ? { type: e.type } : t();
}
function gr(e) {
	if (![
		"starting",
		"ready",
		"unavailable",
		"private",
		"recovery"
	].includes(e.status) || e.rows.length > 24 || typeof e.busy != "boolean" || typeof e.enabled != "boolean") throw Error("FENNEVIA_LOCAL_EXTENSION_SNAPSHOT_INVALID");
	return Object.freeze({
		status: e.status,
		busy: e.busy,
		enabled: e.enabled,
		rows: Object.freeze(e.rows.map((e) => {
			if (!/^[a-z0-9-]{1,80}$/u.test(e.token) || typeof e.name != "string" || e.name.length > 160 || typeof e.version != "string" || e.version.length > 64 || typeof e.enabled != "boolean" || !pr.includes(e.state)) throw Error("FENNEVIA_LOCAL_EXTENSION_ROW_INVALID");
			return Object.freeze({
				token: e.token,
				name: e.name,
				version: e.version,
				enabled: e.enabled,
				state: e.state
			});
		}))
	});
}
// src/firefox/local-extensions/model.ts
var U = Object.freeze({
	entries: 24,
	registry: 524288,
	manifest: 262144,
	files: 4096,
	depth: 16,
	file: 16777216,
	archive: 67108864,
	total: 134217728,
	permissions: 256
}), _r = "fennevia.localExtensions.enabled", vr = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/u, W = class extends Error {
	code;
	symbol;
	constructor(e, t) {
		super("FENNEVIA_LOCAL_EXTENSION_" + e.replaceAll("-", "_").toUpperCase()), this.code = e, this.symbol = t;
	}
};
function yr(e) {
	return { status: e instanceof W && mr.includes(e.code) ? e.code : "failed" };
}
var br = (e) => typeof e == "object" && !!e && !Array.isArray(e);
function xr(e, t) {
	if (typeof e != "string" || !e || e.length > t || /[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(e)) throw new W("invalid");
	return e;
}
function Sr(e) {
	if (!Array.isArray(e) || e.length > U.permissions) throw new W("too-large");
	return Object.freeze([...new Set(e.map((e) => xr(e, 512)))].sort());
}
function Cr(e) {
	if (!br(e)) throw new W("invalid");
	let t = xr(e.id, 255);
	if (!/^(?:\{[0-9a-f-]{36}\}|[^\s@]+@[^\s@]+)$/iu.test(t)) throw new W("missing-id");
	return {
		id: t,
		name: xr(e.name, 160),
		version: xr(e.version, 64),
		required: Sr(e.required),
		optional: Sr(e.optional)
	};
}
function wr(e) {
	if (!br(e) || typeof e.key != "string" || !vr.test(e.key) || typeof e.generation != "string" || !vr.test(e.generation) || ![
		"folder",
		"xpi",
		"zip"
	].includes(String(e.kind)) || typeof e.digest != "string" || !/^[a-f0-9]{64}$/u.test(e.digest)) throw new W("corrupt");
	return {
		key: e.key,
		generation: e.generation,
		kind: e.kind,
		digest: e.digest
	};
}
function Tr(e) {
	if (e === null) return {
		version: 1,
		revision: 0,
		entries: []
	};
	if (e.length > U.registry) throw new W("corrupt");
	try {
		let t = JSON.parse(e);
		if (!br(t) || t.version !== 1 || !Number.isSafeInteger(t.revision) || t.revision < 0 || !Array.isArray(t.entries) || t.entries.length > U.entries) throw new W("corrupt");
		let n = new Set(), r = new Set(), i = t.entries.map((e) => {
			if (!br(e) || typeof e.enabled != "boolean" || typeof e.interrupted != "boolean") throw new W("corrupt");
			let t = Cr(e), i = wr(e.payload), a = e.pending === void 0 ? void 0 : wr(e.pending);
			if (a && (a.key !== i.key || a.generation === i.generation || !e.interrupted) || n.has(t.id) || r.has(i.key)) throw new W("corrupt");
			return n.add(t.id), r.add(i.key), {
				...t,
				payload: i,
				...a ? { pending: a } : {},
				enabled: e.enabled,
				interrupted: e.interrupted
			};
		});
		return {
			version: 1,
			revision: t.revision,
			entries: i
		};
	} catch {
		throw new W("corrupt");
	}
}
function Er(e) {
	let t = xr(e, 1024), n = t.replace(/\/$/u, "").split("/");
	if (n.length > U.depth || n.some((e) => !e || e === "." || e === ".." || /[\\:\p{Cc}]/u.test(e) || /[. ]$/u.test(e))) throw new W("invalid");
	return t;
}
function Dr(e, t) {
	return e.id === t.id && e.name === t.name && e.version === t.version && JSON.stringify(e.required) === JSON.stringify(t.required) && JSON.stringify(e.optional) === JSON.stringify(t.optional);
}
// src/firefox/local-extensions/native.ts
var Or = (e) => {
	if (typeof e != "object" || !e) throw new W("unavailable");
	return e;
};
function kr(e, t) {
	let n = Or(e), r = t.find((e) => typeof n[e] != "function");
	if (r) throw new W("unavailable", r);
}
function Ar(e) {
	let t = Or(e);
	for (let e of [
		"Cc",
		"Ci",
		"IOUtils",
		"PathUtils",
		"ChromeUtils",
		"Services"
	]) Or(t[e]);
	let { Cc: n, Ci: r, IOUtils: i, PathUtils: a, ChromeUtils: o, Services: s } = e, c = {
		Cc: n,
		Ci: r,
		IOUtils: i,
		PathUtils: a,
		ChromeUtils: o,
		Services: s
	};
	if (c.Services.appinfo.OS !== "WINNT") throw new W("unavailable");
	kr(c.IOUtils, [
		"exists",
		"stat",
		"readUTF8",
		"writeUTF8",
		"copy",
		"makeDirectory",
		"getChildren",
		"remove",
		"computeHexDigest"
	]), kr(c.PathUtils, [
		"join",
		"filename",
		"parent"
	]), kr(c.ChromeUtils, ["importESModule"]);
	let l = c.ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs").AddonManager;
	kr(l, [
		"getAddonByID",
		"installTemporaryAddon",
		"addAddonListener",
		"removeAddonListener"
	]);
	let u = c.ChromeUtils.importESModule("resource://gre/modules/Extension.sys.mjs").ExtensionData;
	if (typeof u != "function") throw new W("unavailable", "ExtensionData");
	let d = c.IOUtils, f = c.PathUtils, p = c.Services, m = p.dirsvc.get("ProfD", c.Ci.nsIFile).path, h = f.join(m, "fennevia", "local-extensions"), g = f.join(h, "owner.json"), _ = f.join(h, "registry.json"), v = "{\"owner\":\"fennevia-local-extensions\",\"version\":1}", y = p.env.get("SystemDrive").toLowerCase(), b = () => {
		let e = p.uuid.generateUUID().toString().replace(/[{}]/gu, "").toLowerCase();
		if (!vr.test(e)) throw new W("unavailable");
		return e;
	}, x = (e) => {
		let t = c.Cc["@mozilla.org/file/local;1"].createInstance(c.Ci.nsIFile);
		return kr(t, [
			"initWithPath",
			"normalize",
			"isDirectory",
			"isFile"
		]), t.initWithPath(e), t;
	}, S = async (e, t = !1) => {
		if (!/^[a-z]:\\/iu.test(e) || e.slice(0, 2).toLowerCase() !== y || /[\p{Cc}]/u.test(e) || e.slice(3).split("\\").some((e) => !e || e === "." || e === ".." || /[. ]$/u.test(e) || /[:*?"<>|]/u.test(e))) throw new W("unsupported-location");
		let n = x(e);
		for (; n;) {
			if (await d.exists(n.path)) {
				try {
					if (!Number.isFinite(n.fileSize)) throw new W("unsupported-location");
				} catch {
					throw new W("unsupported-location");
				}
				if (!n.isDirectory() && !n.isFile()) throw new W("unsupported-location");
				let e = n.clone();
				/^[a-z]:\\?$/iu.test(n.path) || e.normalize();
				let t = (e) => /^[a-z]:\\?$/iu.test(e) ? e.slice(0, 2).toLowerCase() : e.toLowerCase();
				if (t(n.target) !== t(n.path) || t(e.path) !== t(n.path)) throw new W("unsupported-location");
			} else if (!t) throw new W("corrupt");
			n = n.parent;
		}
	}, C = async (e, t) => {
		await S(e);
		let n = await d.stat(e);
		if (n.type !== "regular" || n.size > t) throw new W("too-large");
		let r = await d.readUTF8(e);
		if (r.length > t) throw new W("too-large");
		return r;
	}, w = async (e) => {
		if (await S(h, !0), !await d.exists(h)) {
			if (!e) return !1;
			await d.makeDirectory(h, { ignoreExisting: !1 }), await d.writeUTF8(g, v, { mode: "create" });
		}
		if (await C(g, 128) !== v) throw new W("corrupt");
		return !0;
	}, T = (e) => f.join(h, e.key, e.generation), E = (e) => f.join(T(e), e.kind === "folder" ? "content" : `content.${e.kind}`), D = async (e) => {
		let t = [], n = 0, r = 0, i = async (e, a, o) => {
			if (++r > U.files || o > U.depth) throw new W("too-large");
			await S(e);
			let s = await d.stat(e);
			if (s.type === "directory") {
				t.push({
					name: a + "/",
					size: 0,
					digest: ""
				});
				let n = await d.getChildren(e);
				if (n.length > U.files) throw new W("too-large");
				for (let t of n.sort()) {
					let n = f.filename(t);
					if (Er(n), t !== f.join(e, n)) throw new W("invalid");
					await i(t, a ? a + "/" + n : n, o + 1);
				}
			} else if (s.type === "regular") {
				n += s.size;
				let r = a === "" ? U.archive : U.file;
				if (s.size < 0 || s.size > r || n > U.total) throw new W("too-large");
				t.push({
					name: a,
					size: s.size,
					digest: await d.computeHexDigest(e, "sha256")
				});
			} else throw new W("unsupported-location");
		};
		return await i(e, "", 0), t;
	}, O = async (e) => {
		let t = c.Cc["@mozilla.org/libjar/zip-reader;1"].createInstance(c.Ci.nsIZipReader);
		kr(t, [
			"open",
			"close",
			"findEntries",
			"getEntry",
			"test"
		]), t.open(x(e));
		try {
			let e = new Set(), n = t.findEntries(null), r = 0, i = 0, a = !1;
			for (; n.hasMore();) {
				if (++r > U.files) throw new W("too-large");
				let o = Er(n.getNext()), s = o.replace(/\/$/u, "").toLowerCase();
				if (e.has(s)) throw new W("invalid");
				e.add(s);
				let c = t.getEntry(o);
				if (i += c.realSize, c.realSize < 0 || c.realSize > U.file || i > U.total || o === "manifest.json" && (a = !0, c.realSize > U.manifest)) throw new W("too-large");
			}
			if (!a) throw new W("invalid");
			t.test(null);
		} finally {
			t.close();
		}
	}, k = async (e, t) => {
		let n = f.join(T(e), "owner.json");
		return await d.writeUTF8(n, JSON.stringify({
			owner: "fennevia",
			key: e.key,
			generation: e.generation,
			kind: e.kind,
			files: t
		}), { mode: "create" }), d.computeHexDigest(n, "sha256");
	}, A = async (e) => {
		let t = wr(e);
		await w(!1);
		let n = T(t);
		await S(n);
		let r = f.join(n, "owner.json"), i = JSON.parse(await C(r, U.registry));
		if (i.owner !== "fennevia" || i.key !== t.key || i.generation !== t.generation || i.kind !== t.kind || await d.computeHexDigest(r, "sha256") !== t.digest) throw new W("corrupt");
		let a = [r, E(t)].sort();
		if (JSON.stringify((await d.getChildren(n)).sort()) !== JSON.stringify(a) || JSON.stringify(await D(E(t))) !== JSON.stringify(i.files)) throw new W("corrupt");
	}, j = (e) => p.io.newFileURI(x(E(e))).spec, M = (e) => {
		let t = Or(e), n = [];
		for (let [e, r] of [
			["permissions", "permission"],
			["origins", "site"],
			["data_collection", "data"]
		]) {
			let i = t[e] ?? [];
			for (let e of Sr(i)) n.push(r + ":" + e);
		}
		return Sr(n);
	};
	return {
		uuid: b,
		verify: A,
		uri: j,
		ready: async () => {
			await l.readyPromise;
		},
		allowed: () => !p.appinfo.inSafeMode && !p.prefs.getBoolPref("fennevia.safeStart", !1) && p.prefs.getBoolPref("xpinstall.enabled", !0) && (p.policies?.isAllowed("xpinstall") ?? !0),
		enabled: () => p.prefs.getBoolPref(_r, !1),
		setEnabled: (e) => p.prefs.setBoolPref(_r, e),
		async read() {
			return !await w(!1) || !await d.exists(_) ? null : C(_, U.registry);
		},
		async write(e, t) {
			if (e.length > U.registry) throw new W("too-large");
			if (await w(!0), (await d.exists(_) ? await C(_, U.registry) : null) !== t) throw new W("changed");
			let n = f.join(h, b() + ".tmp");
			await S(n, !0);
			try {
				await d.writeUTF8(_, e, {
					tmpPath: n,
					flush: !0
				});
			} finally {
				await d.exists(n) && (await S(n), await d.remove(n));
			}
		},
		async choose(e, t, n, r) {
			let i = Or(e), a = Or(c.Ci.nsIFilePicker), o = c.Cc["@mozilla.org/filepicker;1"].createInstance(c.Ci.nsIFilePicker);
			return kr(o, [
				"init",
				"appendFilter",
				"open"
			]), o.init(i.browsingContext, xr(n, 120), t === "folder" ? a.modeGetFolder : a.modeOpen), t === "file" && o.appendFilter("Firefox extensions", "*.xpi;*.zip"), new Promise((e, t) => {
				let n = !1, i = (t) => {
					n || (n = !0, r.removeEventListener("abort", s), e(t));
				}, s = () => i(null);
				if (r.addEventListener("abort", s, { once: !0 }), r.aborted) s();
				else try {
					o.open((e) => {
						if (!n) try {
							i(e === a.returnOK ? o.file?.path ?? null : null);
						} catch (e) {
							n = !0, r.removeEventListener("abort", s), t(e);
						}
					});
				} catch (e) {
					n = !0, r.removeEventListener("abort", s), t(e);
				}
			});
		},
		async stage(e, t, n) {
			await S(e), await w(!0);
			let r = e.split(".").at(-1)?.toLowerCase();
			if (t === "file" && r !== "xpi" && r !== "zip") throw new W("invalid");
			let i = {
				key: n ?? b(),
				generation: b(),
				kind: t === "folder" ? "folder" : r,
				digest: "0".repeat(64)
			};
			wr(i);
			let a = await D(e);
			if (t === "folder") {
				let e = a.find((e) => e.name === "manifest.json");
				if (!e || e.size > U.manifest) throw new W("invalid");
			} else await O(e);
			let o = T(i);
			await S(o, !0), await d.makeDirectory(o, { ignoreExisting: !1 });
			let s = E(i);
			try {
				for (let t of a) {
					let n = t.name.replace(/\/$/u, ""), r = n ? f.join(s, ...n.split("/")) : s;
					if (await S(r, !0), t.name.endsWith("/")) await d.makeDirectory(r, { ignoreExisting: !1 });
					else {
						let t = n ? f.join(e, ...n.split("/")) : e;
						await S(t), await d.copy(t, r, { noOverwrite: !0 });
					}
				}
				let t = await D(s);
				if (JSON.stringify(t) !== JSON.stringify(a)) throw new W("changed");
				return {
					...i,
					digest: await k(i, t)
				};
			} catch (e) {
				throw await d.exists(s) && (await D(s)).every((e) => a.some((t) => t.name === e.name)) && (await S(o), await d.remove(s, { recursive: !0 })), (await d.getChildren(o)).length === 0 && await d.remove(o), e;
			}
		},
		async inspect(e) {
			await A(e);
			let t = j(e);
			e.kind !== "folder" && await O(E(e));
			let n = p.io.newURI(e.kind === "folder" ? t.replace(/\/?$/u, "/") : `jar:${t}!/`), r = new u(n);
			if (await r.loadManifest(), r.errors.length || r.type !== "extension") throw new W("incompatible");
			if (!r.id) throw new W("missing-id");
			return Cr({
				id: r.id,
				name: r.manifest.name,
				version: r.manifest.version,
				required: Sr([...M(r.getRequiredPermissions()), ...M(r.getRequestedPermissions())]),
				optional: M(r.manifestOptionalPermissions)
			});
		},
		async remove(e) {
			if (wr(e), await w(!1), !await d.exists(T(e))) return;
			await A(e);
			let t = T(e);
			await S(t), await d.remove(t, { recursive: !0 });
			let n = f.parent(t);
			await S(n), (await d.getChildren(n)).length === 0 && await d.remove(n);
		},
		get: (e) => l.getAddonByID(e),
		install: (e) => l.installTemporaryAddon(x(E(e))),
		listen(e) {
			let t = Object.fromEntries(Object.entries({
				onInstalling: "installing",
				onInstalled: "installed",
				onDisabled: "disabled",
				onEnabled: "enabled",
				onUninstalled: "removed"
			}).map(([t, n]) => [t, (t) => e(n, t)]));
			return l.addAddonListener(t), () => l.removeAddonListener(t);
		},
		open(e, t) {
			let n = Or(e);
			kr(n, ["openTrustedLinkIn"]), n.openTrustedLinkIn(t === "open-addons" ? "about:addons" : "about:debugging#/runtime/this-firefox", "tab");
		}
	};
}
// src/firefox/local-extensions/service.ts
function jr(e, t) {
	let n = {
		version: 1,
		revision: 0,
		entries: []
	}, r = null, i = "starting", a = !1, o = !1, s = !1, c = null, l = Promise.resolve(), u = null, d = null, f = new Map(), p = new Map(), m = new Set(), h = new Set(), g = new Set(), _ = (e) => n.entries.find((t) => t.payload.key === e), v = () => {
		for (let e of m) try {
			e();
		} catch (n) {
			m.delete(e), t(n);
		}
	}, y = (e) => {
		let t = l.then(e);
		return l = t.catch(() => void 0), t;
	}, b = async (t) => {
		let i = {
			version: 1,
			revision: n.revision + 1,
			entries: t
		}, a = JSON.stringify(i);
		Tr(a), await e.write(a, r), n = i, r = a, v();
	}, x = async (e) => b(n.entries.some((t) => t.payload.key === e.payload.key) ? n.entries.map((t) => t.payload.key === e.payload.key ? e : t) : [...n.entries, e]), S = (t, n) => {
		let r = f.get(n);
		return !!t && !!r && t === r.addon && t.temporarilyInstalled && t.id === n && t.sourceURI?.spec === e.uri(r.payload);
	}, C = async (t) => {
		let n = await e.get(t);
		return n ? S(n, t) ? (await n.disable(), !0) : !1 : !0;
	}, w = (e) => {
		let t = n.entries.find((t) => t.id === e);
		t && p.set(t.payload.key, "conflict"), d?.id === e && (d.conflict = !0);
	}, T = (e, r) => {
		if (a) return;
		let i = n.entries.find((e) => e.id === r.id);
		if (i || d?.id === r.id) {
			if (d?.id === r.id) r.sourceURI?.spec !== d.uri && !S(r, r.id) && w(r.id);
			else {
				if (e === "installing" || e === "installed") {
					if (S(r, r.id)) return;
					w(r.id);
				} else if (e === "enabled") {
					i && S(r, r.id) && (p.set(i.payload.key, "loaded"), v());
					return;
				}
				i && ((e === "disabled" && S(r, r.id) || e === "removed") && p.set(i.payload.key, "disabled"), v(), y(async () => {
					if (a) return;
					let e = _(i.payload.key);
					e && await x({
						...e,
						enabled: !1,
						interrupted: !!e.pending
					});
				}).catch(t));
			}
		}
	}, E = async (n, r, i = !1) => {
		if (!r() || !e.allowed()) throw new W("cancelled");
		if (await e.verify(n.payload), !Dr(n, await e.inspect(n.payload))) throw new W("changed");
		let s = await e.get(n.id);
		if (s && !S(s, n.id)) throw new W("conflict");
		let c = _(n.payload.key), l = c && c.payload.generation !== n.payload.generation ? {
			...c,
			pending: n.payload,
			enabled: !1,
			interrupted: !0
		} : {
			...n,
			enabled: !0,
			interrupted: !0
		};
		if (await x(l), !r()) throw new W("cancelled");
		if (s = await e.get(n.id), s && !S(s, n.id)) throw new W("conflict");
		p.set(n.payload.key, "loading"), v();
		let u = {
			id: n.id,
			uri: e.uri(n.payload),
			conflict: !1
		};
		d = u;
		let m;
		try {
			i && s && s.sourceURI?.spec === u.uri ? (await s.enable(), m = s) : m = await e.install(n.payload);
			let t = await e.get(n.id);
			if (m.id !== n.id || !m.temporarilyInstalled || m.sourceURI?.spec !== u.uri || t !== m) throw new W("conflict");
			if (f.set(n.id, {
				addon: m,
				payload: n.payload
			}), u.conflict || !r() || !e.allowed()) throw o || await C(n.id), new W(u.conflict ? "conflict" : "cancelled");
			if (m.appDisabled) throw new W("incompatible");
			let { pending: a, ...c } = n;
			await x({
				...c,
				enabled: !0,
				interrupted: !1
			}), a && await e.remove(a), p.set(n.payload.key, "loaded");
		} catch (e) {
			let r = u.conflict || yr(e).status === "conflict";
			if (p.set(n.payload.key, r ? "conflict" : "failed"), m && !o && await C(n.id), !a) {
				let e = _(n.payload.key);
				if (e) try {
					await x({
						...e,
						enabled: !1,
						interrupted: !!e.pending || !r
					});
				} catch (e) {
					throw t(e), new W("partial");
				}
			}
			throw e;
		} finally {
			d = null, v();
		}
	}, D = async (e, t, n = !1) => {
		try {
			await E(e, t, n);
		} catch (t) {
			let n = yr(t).status;
			p.set(e.payload.key, n === "conflict" ? "conflict" : n === "changed" || n === "corrupt" ? "corrupt" : "failed");
			let r = _(e.payload.key);
			throw !a && r?.enabled && await x({
				...r,
				enabled: !1
			}), v(), t;
		}
	}, O = () => (c ??= y(async () => {
		try {
			if (a || !e.allowed()) {
				i = "unavailable";
				return;
			}
			if (await e.ready(), a || (r = await e.read(), a)) return;
			n = Tr(r), u = e.listen(T), i = "ready";
			for (let e of n.entries) p.set(e.payload.key, e.interrupted ? "interrupted" : e.enabled ? "waiting" : "disabled");
			if (v(), !e.enabled()) return;
			s = !0;
			for (let r of [...n.entries]) {
				if (a || !e.enabled() || !e.allowed()) break;
				if (r.enabled && !r.interrupted) try {
					await D(r, () => !a && e.enabled());
				} catch (e) {
					p.set(r.payload.key, yr(e).status === "conflict" ? "conflict" : "failed"), t(e);
				}
			}
		} catch (e) {
			i = "recovery", t(e);
		} finally {
			s = !1, v();
		}
	}), c);
	function k(r, o, c) {
		let l = !0, u = 0, w = null, T = null, E = new Map(), k = new Map(), A = -1, j = new Set(), M = () => (A !== n.revision && (E.clear(), k.clear(), A = n.revision), gr({
			status: l ? o ? "private" : i : "unavailable",
			enabled: !o && e.enabled(),
			busy: !o && s,
			rows: o || !l ? [] : n.entries.map((t) => {
				let r = t.payload.key, i = k.get(r);
				return i || (i = e.uuid(), k.set(r, i)), E.set(i, {
					key: r,
					revision: n.revision
				}), {
					token: i,
					name: t.name,
					version: t.version,
					enabled: t.enabled,
					state: p.get(r) ?? (t.enabled ? "waiting" : "disabled")
				};
			})
		})), N = () => {
			if (!l) return;
			let e = M();
			for (let n of j) try {
				n(e);
			} catch (e) {
				j.delete(n), t(e);
			}
		}, ee = async () => {
			let t = w;
			w = null, t && (await e.remove(t.payload), g.delete(t.payload.generation));
		}, P = () => (u++, T?.abort(), T = null, y(ee).then(() => ({ status: "cancelled" })).catch((e) => (t(e), yr(e)))), F = () => {
			l && (l = !1, c.removeEventListener("abort", F), m.delete(N), h.delete(F), j.clear(), E.clear(), k.clear(), P());
		};
		return h.add(F), c.addEventListener("abort", F, { once: !0 }), m.add(N), c.aborted ? F() : o || O(), Object.freeze({
			snapshot: M,
			subscribe(e) {
				return j.add(e), () => j.delete(e);
			},
			request: async (c) => {
				let m;
				try {
					m = hr(c);
				} catch (e) {
					return t(e), { status: "invalid" };
				}
				if (!l || o || a) return { status: "unavailable" };
				if (m.type === "cancel") return P();
				if (m.type === "open-addons" || m.type === "open-debugging") try {
					return e.open(r, m.type), { status: "done" };
				} catch (e) {
					return t(e), yr(e);
				}
				if (s) return { status: "busy" };
				let h = "token" in m ? m.token : void 0, O = h ? E.get(h) : void 0, A = ++u, j = () => l && !a && A === u;
				return y(async () => {
					if (!j()) return { status: "cancelled" };
					if (i !== "ready" || !e.allowed()) return { status: "unavailable" };
					s = !0, v();
					try {
						if (O && O.revision !== n.revision) throw new W("changed");
						let i = O ? _(O.key) : void 0;
						if (m.type === "prepare") {
							if (h && !i) throw new W("changed");
							if (i?.pending) throw new W("interrupted");
							if (!i && n.entries.length >= U.entries || (await ee(), g.size >= U.entries)) throw new W("too-large");
							T = new AbortController();
							let t = await e.choose(r, m.source, m.title, T.signal);
							if (T = null, !t || !j()) return { status: "cancelled" };
							let a = await e.stage(t, m.source, i?.payload.key);
							g.add(a.generation);
							try {
								let t = await e.inspect(a);
								if (!j()) throw new W("cancelled");
								if (i && i.id !== t.id) throw new W("conflict");
								let r = n.entries.find((e) => e.id === t.id && e.payload.key !== a.key), o = await e.get(t.id);
								if (r || o && !S(o, t.id)) throw new W("conflict");
								return w = {
									payload: a,
									metadata: t,
									revision: n.revision,
									key: i?.payload.key,
									token: e.uuid()
								}, {
									status: "preview",
									token: w.token,
									name: t.name,
									version: t.version,
									update: !!i,
									required: t.required,
									optional: t.optional
								};
							} catch (t) {
								throw await e.remove(a), g.delete(a.generation), t;
							}
						}
						if (m.type === "confirm") {
							let r = w;
							if (!r || r.token !== m.token || r.revision !== n.revision) throw new W("changed");
							w = null, g.delete(r.payload.generation);
							let i = r.key ? _(r.key) : void 0, a = {
								...r.metadata,
								payload: r.payload,
								enabled: !0,
								interrupted: !1
							};
							e.setEnabled(!0);
							try {
								await D(a, j);
							} catch (t) {
								let n = _(a.payload.key);
								throw n?.payload.generation !== a.payload.generation && n?.pending?.generation !== a.payload.generation && await e.remove(a.payload), t;
							}
							if (i) try {
								await e.remove(i.payload);
							} catch (e) {
								return t(e), { status: "partial" };
							}
							return { status: "done" };
						}
						if (m.type === "disable-all") {
							e.setEnabled(!1), await b(n.entries.map((e) => ({
								...e,
								enabled: !1
							})));
							let r = !1;
							for (let i of n.entries) if (p.get(i.payload.key) !== "disabled") try {
								if (d = {
									id: i.id,
									uri: e.uri(i.payload),
									conflict: !1
								}, !await C(i.id) || d.conflict) {
									p.set(i.payload.key, "conflict"), r = !0;
									continue;
								}
								p.set(i.payload.key, "disabled");
							} catch (e) {
								r = !0, t(e);
							} finally {
								d = null;
							}
							return { status: r ? "partial" : "done" };
						}
						if (!i) throw new W("changed");
						if (m.type === "enable" || m.type === "reload") return e.setEnabled(!0), await D(i, j, m.type === "enable"), { status: "done" };
						let a = await e.get(i.id);
						if (a && !S(a, i.id)) throw new W("conflict");
						d = {
							id: i.id,
							uri: e.uri(i.payload),
							conflict: !1
						};
						try {
							await x({
								...i,
								enabled: !1
							});
							let t = await e.get(i.id);
							if (d.conflict || t && (!S(t, i.id) || t !== a)) throw new W("conflict");
							t && await (m.type === "remove" ? t.uninstall() : t.disable()), p.set(i.payload.key, "disabled"), m.type === "remove" && (f.delete(i.id), await e.remove(i.payload), i.pending && await e.remove(i.pending), await b(n.entries.filter((e) => e.payload.key !== i.payload.key)), p.delete(i.payload.key), k.delete(i.payload.key));
						} finally {
							d = null;
						}
						return { status: "done" };
					} catch (e) {
						return t(e), yr(e);
					} finally {
						s = !1, v();
					}
				});
			}
		});
	}
	return {
		session: k,
		async stop(e = !1) {
			if (!a) {
				o = e, a = !0, u?.(), u = null;
				for (let e of [...h]) e();
				if (m.clear(), await l, !o) for (let e of f.keys()) try {
					await C(e);
				} catch (e) {
					t(e);
				}
				f.clear();
			}
		}
	};
}
// src/firefox/local-extensions.ts
function Mr(e) {
	let t = (t) => e(t, t instanceof W ? t.symbol : void 0), n = null, r = !1, i = !1, a = null, o = null, s = (e) => (i = !0, a ??= (n?.stop(e) ?? Promise.resolve()).finally(() => {
		o?.(), o = null;
	}), a);
	return {
		forWindow(e) {
			if (!(i || r || e.isPrivate)) try {
				if (!n) {
					n = jr(Ar(globalThis), t);
					let e = globalThis.IOUtils?.profileBeforeChange;
					if (!e || typeof e.addBlocker != "function" || typeof e.removeBlocker != "function") throw new W("unavailable", "IOUtils.profileBeforeChange");
					let r = () => s(!0);
					e.addBlocker("Fennevia local extension cleanup", r), o = () => e.removeBlocker(r);
				}
				return n.session(e.window, !1, e.signal);
			} catch (e) {
				r = !0, t(e), s(!1).catch(t);
				return;
			}
		},
		stop: s
	};
}
// src/app/navigation-state.ts
var Nr = 2048, Pr = 4096, Fr = (e) => {
	let t = Error(e);
	return t.name = "FenneviaNavigationStateError", Object.defineProperties(t, {
		fenneviaCode: {
			enumerable: !1,
			value: e
		},
		fenneviaPhase: {
			enumerable: !1,
			value: "navigation-state"
		}
	}), t;
};
function Ir(e) {
	if (!e || typeof e != "object") throw Fr("FENNEVIA_NAVIGATION_POINTER_GESTURE_INVALID");
	let t = e;
	if (typeof t.altKey != "boolean" || typeof t.ctrlKey != "boolean" || typeof t.metaKey != "boolean" || typeof t.shiftKey != "boolean" || !Number.isInteger(t.button) || t.button < 0 || t.button > 2) throw Fr("FENNEVIA_NAVIGATION_POINTER_GESTURE_INVALID");
	return Object.freeze({
		altKey: t.altKey,
		button: t.button,
		ctrlKey: t.ctrlKey,
		metaKey: t.metaKey,
		shiftKey: t.shiftKey
	});
}
// src/firefox/navigation/support.ts
var Lr = Object.freeze({
	back: Object.freeze({
		id: "Browser:Back",
		method: "back"
	}),
	forward: Object.freeze({
		id: "Browser:Forward",
		method: "forward"
	}),
	newTab: Object.freeze({
		id: "cmd_newNavigatorTabNoEvent",
		method: "openTab"
	}),
	reload: Object.freeze({
		id: "Browser:Reload",
		method: "reload"
	}),
	stop: Object.freeze({
		id: "Browser:Stop",
		method: "stop"
	})
}), Rr = Object.freeze(["TabSelect", "TabAttrModified"]), zr = new Set([
	"busy",
	"label",
	"selected"
]), Br = "Browser:OpenLocation", Vr = Object.freeze({
	selectAll: !0,
	source: "ctrl-l",
	type: "address-popup-open"
}), Hr = Object.freeze({ status: "accepted" }), Ur = Object.freeze({
	reason: "empty",
	status: "rejected"
}), Wr = Object.freeze({
	reason: "too-long",
	status: "rejected"
}), Gr = Object.freeze({
	reason: "unsafe-scheme",
	status: "rejected"
}), Kr = /^\s*(?:data|javascript|vbscript)\s*:/iu, qr = new Set([
	"about:blank",
	"about:home",
	"about:newtab",
	"about:privatebrowsing"
]), Jr = Object.freeze({
	associated: "associated",
	"cert-error-page": "certificate-error",
	chrome: "internal",
	extension: "extension",
	file: "local",
	"https-only-error-page": "https-only-error",
	"net-error-page": "network-error",
	"not-secure": "not-secure",
	secure: "secure",
	"secure-cert-user-overridden": "secure-certificate-override",
	"secure-etsi": "secure-qualified-certificate",
	"secure-ev": "secure-verified-organization"
}), Yr = (e) => `document.commands[${e.replaceAll(":", "-")}]`, G = (e) => typeof e == "object" && !!e, K = (e) => typeof e == "function", Xr = (e) => G(e) && K(e.addEventListener) && K(e.removeEventListener), Zr = (e) => e.gBrowser, Qr = (e, t) => {
	let n = Zr(e);
	return G(n) ? n[t] : void 0;
}, $r = (e, t) => {
	let n = Qr(e, "selectedBrowser");
	return G(n) ? n[t] : void 0;
}, ei = (e, t) => {
	let n = e.BrowserCommands;
	return G(n) ? n[t] : void 0;
}, ti = (e, t) => {
	let n = e.gURLBar;
	return G(n) ? n[t] : void 0;
}, ni = (e, t) => e[t], ri = (e) => {
	let t = e.document;
	return G(t) ? t.documentElement : void 0;
}, ii = (e, t) => {
	let n = e.document;
	if (G(n) && K(n.getElementById)) return Reflect.apply(n.getElementById, n, [t]);
}, ai = (e) => G(e) && K(e.hasAttribute), oi = (e) => Xr(e) && typeof e.untrimmedValue == "string" && typeof e.value == "string" && K(e.getAttribute) && K(e.handleCommand), si = (e) => G(e) && K(e.getConnectionSecurityInformation), ci = (e) => G(e) && K(e.onContentBlockingEvent), li = (e) => G(e) && K(e.canHandle), ui = (e) => G(e) && typeof e.canGoBack == "boolean" && typeof e.canGoForward == "boolean", di = (e) => G(e) && (typeof e.displaySpec == "string" || typeof e.spec == "string"), fi = Object.freeze([
	Object.freeze({
		isAvailable: ui,
		name: "firefox.navigation-selected-browser",
		read: (e) => Qr(e, "selectedBrowser"),
		symbol: "window.gBrowser.selectedBrowser.canGoBack"
	}),
	Object.freeze({
		isAvailable: di,
		name: "firefox.navigation-current-uri",
		read: (e) => $r(e, "currentURI"),
		symbol: "window.gBrowser.selectedBrowser.currentURI.displaySpec"
	}),
	Object.freeze({
		isAvailable: K,
		name: "firefox.navigation-selected-browser-focus",
		read: (e) => $r(e, "focus"),
		symbol: "window.gBrowser.selectedBrowser.focus"
	}),
	Object.freeze({
		isAvailable: (e) => G(e) && K(e.getAttribute),
		name: "firefox.navigation-selected-tab",
		read: (e) => Qr(e, "selectedTab"),
		symbol: "window.gBrowser.selectedTab.getAttribute"
	}),
	Object.freeze({
		isAvailable: Xr,
		name: "firefox.navigation-tab-events",
		read: (e) => Qr(e, "tabContainer"),
		symbol: "window.gBrowser.tabContainer"
	}),
	...[["add-progress-listener", "addTabsProgressListener"], ["remove-progress-listener", "removeTabsProgressListener"]].map(([e, t]) => Object.freeze({
		isAvailable: K,
		name: `firefox.navigation-${e}`,
		read: (e) => Qr(e, t),
		symbol: `window.gBrowser.${t}`
	})),
	Object.freeze({
		isAvailable: K,
		name: "firefox.navigation-mutation-observer",
		read: (e) => e.MutationObserver,
		symbol: "window.MutationObserver"
	}),
	Object.freeze({
		isAvailable: (e) => typeof e == "string",
		name: "firefox.navigation-urlbar-value",
		read: (e) => ti(e, "value"),
		symbol: "window.gURLBar.value"
	}),
	Object.freeze({
		isAvailable: (e) => typeof e == "string",
		name: "firefox.navigation-urlbar-untrimmed-value",
		read: (e) => ti(e, "untrimmedValue"),
		symbol: "window.gURLBar.untrimmedValue"
	}),
	Object.freeze({
		isAvailable: K,
		name: "firefox.navigation-urlbar-submission",
		read: (e) => ti(e, "handleCommand"),
		symbol: "window.gURLBar.handleCommand"
	}),
	Object.freeze({
		isAvailable: K,
		name: "firefox.navigation-urlbar-proxy-state",
		read: (e) => ti(e, "getAttribute"),
		symbol: "window.gURLBar.getAttribute"
	}),
	Object.freeze({
		isAvailable: si,
		name: "firefox.navigation-connection-security",
		read: (e) => ni(e, "gIdentityHandler"),
		symbol: "window.gIdentityHandler.getConnectionSecurityInformation"
	}),
	Object.freeze({
		isAvailable: ci,
		name: "firefox.navigation-tracking-protection",
		read: (e) => ni(e, "gProtectionsHandler"),
		symbol: "window.gProtectionsHandler.onContentBlockingEvent"
	}),
	Object.freeze({
		isAvailable: li,
		name: "firefox.navigation-tracking-protection-availability",
		read: (e) => ni(e, "ContentBlockingAllowList"),
		symbol: "window.ContentBlockingAllowList.canHandle"
	}),
	Object.freeze({
		isAvailable: (e) => ai(e) && Xr(e),
		name: "firefox.navigation-open-location-command",
		read: (e) => ii(e, Br),
		symbol: Yr(Br)
	}),
	Object.freeze({
		isAvailable: (e) => G(e) && K(e.hasAttribute),
		name: "firefox.navigation-shell-health-gate",
		read: ri,
		symbol: "document.documentElement.hasAttribute"
	}),
	...Object.values(Lr).flatMap(({ id: e, method: t }) => [Object.freeze({
		isAvailable: ai,
		name: `firefox.navigation-command-${t}`,
		read: (t) => ii(t, e),
		symbol: Yr(e)
	}), Object.freeze({
		isAvailable: K,
		name: `firefox.navigation-action-${t}`,
		read: (e) => ei(e, t),
		symbol: `window.BrowserCommands.${t}`
	})]),
	Object.freeze({
		isAvailable: K,
		name: "firefox.navigation-action-home",
		read: (e) => ei(e, "home"),
		symbol: "window.BrowserCommands.home"
	}),
	Object.freeze({
		isAvailable: K,
		name: "firefox.navigation-action-reloadOrDuplicate",
		read: (e) => ei(e, "reloadOrDuplicate"),
		symbol: "window.BrowserCommands.reloadOrDuplicate"
	})
]), pi = (e) => Object.freeze(fi.map((t) => {
	let n = !1, r;
	try {
		n = t.isAvailable(t.read(e));
	} catch (e) {
		r = e;
	}
	return Object.freeze({
		...r === void 0 ? {} : { cause: r },
		snapshot: Object.freeze({
			available: n,
			name: t.name,
			requirement: "required",
			symbol: t.symbol
		})
	});
})), mi = (e) => {
	let t = e.snapshot();
	return Object.freeze({
		buildId: t.buildId,
		firefoxVersion: t.firefoxVersion,
		windowKind: t.windowKind
	});
}, q = (e, t, n, r, i) => new g({
	cause: i,
	code: t,
	context: mi(e),
	phase: n,
	symbol: r
}), hi = (e, t) => e.addressValue === t.addressValue && e.canGoBack === t.canGoBack && e.canGoForward === t.canGoForward && e.connectionSecurity === t.connectionSecurity && e.displayUri === t.displayUri && e.editableAddressValue === t.editableAddressValue && e.loading === t.loading && e.title === t.title && e.trackingProtection === t.trackingProtection, gi = (e) => {
	if (!G(e) || !G(e.detail)) return !0;
	let t = e.detail.changed;
	return !Array.isArray(t) || t.some((e) => typeof e != "string") ? !0 : t.some((e) => zr.has(e));
};
// src/firefox/navigation/controller.ts
function _i({ boundary: e, onError: t, window: n }) {
	if (e.assertOwnsWindow(n), !G(n) || typeof t != "function") throw q(e, "FENNEVIA_FIREFOX_NAVIGATION_OPTIONS_INVALID", "firefox-navigation-create", "window");
	let r = n, i = !1, a = null, o = 0, s = Object.freeze({
		addressValue: "",
		canGoBack: !1,
		canGoForward: !1,
		connectionSecurity: "unavailable",
		displayUri: "",
		editableAddressValue: "",
		loading: !1,
		title: "",
		trackingProtection: "unavailable"
	}), c = null, l = !1, u = [], d = new Set(), f = new Set(), p = () => {
		if (i || !r) throw q(e, "FENNEVIA_FIREFOX_NAVIGATION_DISPOSED", "firefox-navigation-access", "window.gBrowser.selectedBrowser");
		if (a) throw a;
		return e.assertOwnsWindow(r), r;
	}, m = () => {
		let t = p().gBrowser;
		if (!G(t)) throw q(e, "FENNEVIA_FIREFOX_NAVIGATION_CAPABILITY_MISSING", "firefox-navigation-capability", "window.gBrowser");
		return t;
	}, h = () => {
		let t = m().selectedBrowser;
		if (!ui(t)) throw q(e, "FENNEVIA_FIREFOX_NAVIGATION_CAPABILITY_MISSING", "firefox-navigation-snapshot", "window.gBrowser.selectedBrowser.canGoBack");
		return t;
	}, g = () => {
		let t = m().selectedTab;
		if (!G(t) || !K(t.getAttribute)) throw q(e, "FENNEVIA_FIREFOX_NAVIGATION_CAPABILITY_MISSING", "firefox-navigation-snapshot", "window.gBrowser.selectedTab.getAttribute");
		return t;
	}, v = (t) => {
		let n = ii(p(), t);
		if (!ai(n)) throw q(e, "FENNEVIA_FIREFOX_NAVIGATION_CAPABILITY_MISSING", "firefox-navigation-command", Yr(t));
		return n;
	}, y = () => {
		let t = p().gURLBar;
		if (!oi(t)) throw q(e, "FENNEVIA_FIREFOX_NAVIGATION_CAPABILITY_MISSING", "firefox-navigation-capability", "window.gURLBar.handleCommand");
		return t;
	}, x = () => {
		let t = p().gIdentityHandler;
		if (!si(t)) throw q(e, "FENNEVIA_FIREFOX_NAVIGATION_CAPABILITY_MISSING", "firefox-navigation-snapshot", "window.gIdentityHandler.getConnectionSecurityInformation");
		return t;
	}, S = () => {
		let t = p().gProtectionsHandler;
		if (!ci(t)) throw q(e, "FENNEVIA_FIREFOX_NAVIGATION_CAPABILITY_MISSING", "firefox-navigation-snapshot", "window.gProtectionsHandler.onContentBlockingEvent");
		return t;
	}, C = () => {
		let t = p().ContentBlockingAllowList;
		if (!li(t)) throw q(e, "FENNEVIA_FIREFOX_NAVIGATION_CAPABILITY_MISSING", "firefox-navigation-snapshot", "window.ContentBlockingAllowList.canHandle");
		return t;
	}, w = () => {
		let t = pi(p()), n = t.find((e) => !e.snapshot.available);
		if (n) throw q(e, "FENNEVIA_FIREFOX_NAVIGATION_CAPABILITY_MISSING", "firefox-navigation-capability", n.snapshot.symbol, n.cause);
		return Object.freeze(t.map((e) => e.snapshot));
	}, T = (e) => {
		let t = v(e);
		return !Reflect.apply(t.hasAttribute, t, ["disabled"]);
	}, E = (t) => {
		let n = t.currentURI;
		if (!di(n)) throw q(e, "FENNEVIA_FIREFOX_NAVIGATION_CAPABILITY_MISSING", "firefox-navigation-snapshot", "window.gBrowser.selectedBrowser.currentURI.displaySpec");
		let r = typeof n.displaySpec == "string" ? n.displaySpec : n.spec;
		return String(r ?? "").slice(0, Nr);
	}, D = (e) => {
		if (qr.has(e)) return Object.freeze({
			addressValue: "",
			editableAddressValue: ""
		});
		let t = y(), n = Reflect.apply(t.getAttribute, t, ["pageproxystate"]), r = n === "valid" ? t.value : e, i = n === "valid" ? t.untrimmedValue : e;
		return Object.freeze({
			addressValue: r.slice(0, Pr),
			editableAddressValue: i.slice(0, Pr)
		});
	}, O = () => {
		let e = x(), t = Reflect.apply(e.getConnectionSecurityInformation, e, []);
		return typeof t == "string" ? Jr[t] ?? "unavailable" : "unavailable";
	}, k = (e) => {
		let t = C();
		if (Reflect.apply(t.canHandle, t, [e]) !== !0) return "unavailable";
		let n = S();
		return typeof n.hasException != "boolean" || typeof n.anyBlocking != "boolean" || typeof n.anyDetected != "boolean" ? "unavailable" : n.hasException ? "exception" : n.anyBlocking ? "blocking" : n.anyDetected ? "detected" : "no-trackers-detected";
	}, A = () => {
		let e = h(), t = g(), n = E(e), r = D(n);
		return Object.freeze({
			addressValue: r.addressValue,
			canGoBack: T(Lr.back.id),
			canGoForward: T(Lr.forward.id),
			connectionSecurity: O(),
			displayUri: n,
			editableAddressValue: r.editableAddressValue,
			loading: T(Lr.stop.id),
			title: String(Reflect.apply(t.getAttribute, t, ["label"]) ?? "").slice(0, 256),
			trackingProtection: k(e)
		});
	}, j = () => {
		let n = Object.freeze({
			revision: o,
			snapshot: s,
			type: "snapshot"
		});
		for (let r of Array.from(d)) try {
			r(n);
		} catch (n) {
			t(q(e, "FENNEVIA_FIREFOX_NAVIGATION_SUBSCRIBER_FAILED", "firefox-navigation-notify", "navigation.subscribe", n));
		}
	}, M = (e) => {
		let t = A();
		return hi(s, t) && o > 0 ? !1 : (s = t, o += 1, e && j(), !0);
	}, N = (n, r) => {
		a = _(n) ? n : q(e, "FENNEVIA_FIREFOX_NAVIGATION_EVENT_FAILED", "firefox-navigation-event", r, n), t(a);
	}, ee = (e) => {
		if (!(i || a)) try {
			M(!0);
		} catch (t) {
			N(t, e);
		}
	}, P = (e, t, n) => {
		if (!(i || a)) try {
			e === m().selectedBrowser && G(t) && t.isTopLevel === !0 && M(!0);
		} catch (e) {
			N(e, n);
		}
	}, F = Object.freeze({
		onLocationChange(e, t) {
			P(e, t, "window.gBrowser.onLocationChange");
		},
		onStateChange(e, t) {
			P(e, t, "window.gBrowser.onStateChange");
		},
		onSecurityChange(e, t) {
			P(e, t, "window.gBrowser.onSecurityChange");
		},
		onContentBlockingEvent(e, t) {
			P(e, t, "window.gBrowser.onContentBlockingEvent");
		}
	}), te = (e) => ({
		altKey: e.altKey,
		button: e.button,
		ctrlKey: e.ctrlKey,
		metaKey: e.metaKey,
		preventDefault() {},
		shiftKey: e.shiftKey
	}), ne = (t, n) => {
		let r = p().BrowserCommands, i = G(r) ? r[t] : void 0;
		if (!K(i)) throw q(e, "FENNEVIA_FIREFOX_NAVIGATION_CAPABILITY_MISSING", "firefox-navigation-action", `window.BrowserCommands.${t}`);
		try {
			return Reflect.apply(i, r, n === void 0 ? [] : [te(n)]), !0;
		} catch (n) {
			throw q(e, "FENNEVIA_FIREFOX_NAVIGATION_ACTION_FAILED", "firefox-navigation-action", `window.BrowserCommands.${t}`, n);
		}
	}, I = (e, t = !0, n) => {
		let r = Lr[e];
		h();
		let i = v(r.id);
		return t && Reflect.apply(i.hasAttribute, i, ["disabled"]) ? !1 : ne(r.method, n);
	}, re = (t) => {
		if (typeof t != "string") return Ur;
		if (t.length > 4096) return Wr;
		if (t.trim().length === 0) return Ur;
		if (Kr.test(t)) return Gr;
		h();
		let n = y();
		try {
			return n.value = t, Reflect.apply(n.handleCommand, n, []), Hr;
		} catch (t) {
			throw q(e, "FENNEVIA_FIREFOX_ADDRESS_SUBMISSION_FAILED", "firefox-address-submit", "window.gURLBar.handleCommand", t);
		}
	}, ie = () => {
		let e = ri(p());
		return G(e) && K(e.hasAttribute) && !!Reflect.apply(e.hasAttribute, e, ["data-fennevia-healthy"]);
	}, L = (e) => {
		if (!G(e) || !G(e.sourceEvent)) return !1;
		let t = e.sourceEvent.target;
		return G(t) && t.id === "focusURLBar";
	}, ae = (e) => {
		if (!(i || a)) try {
			if (!ie() || !L(e) || f.size === 0) return;
			M(!0);
			let t = !1;
			for (let e of Array.from(f)) t = e(Vr) === !0 || t;
			if (!t || !G(e)) return;
			K(e.preventDefault) && Reflect.apply(e.preventDefault, e, []), K(e.stopPropagation) && Reflect.apply(e.stopPropagation, e, []);
		} catch (e) {
			N(e, Yr(Br));
		}
	}, oe = Object.freeze({
		back: (e) => I("back", !0, e === void 0 ? void 0 : Ir(e)),
		focusContent() {
			let t = h(), n = t.focus;
			if (!K(n)) throw q(e, "FENNEVIA_FIREFOX_NAVIGATION_CAPABILITY_MISSING", "firefox-navigation-focus", "window.gBrowser.selectedBrowser.focus");
			try {
				return Reflect.apply(n, t, []), !0;
			} catch (t) {
				throw q(e, "FENNEVIA_FIREFOX_NAVIGATION_FOCUS_FAILED", "firefox-navigation-focus", "window.gBrowser.selectedBrowser.focus", t);
			}
		},
		forward: (e) => I("forward", !0, e === void 0 ? void 0 : Ir(e)),
		home(e) {
			return h(), ne("home", e === void 0 ? void 0 : Ir(e));
		},
		newTab: () => I("newTab", !1),
		reload(e) {
			return e === void 0 ? I("reload") : (h(), ne("reloadOrDuplicate", Ir(e)));
		},
		reloadOrStop() {
			let e = T(Lr.stop.id) ? "stop" : "reload";
			return I(e), e;
		},
		snapshot() {
			return p(), s;
		},
		stop: () => I("stop"),
		submitAddress: re,
		subscribe(t) {
			if (p(), typeof t != "function") throw q(e, "FENNEVIA_FIREFOX_NAVIGATION_LISTENER_INVALID", "firefox-navigation-subscribe", "navigation.subscribe");
			return d.add(t), b(() => {
				d.delete(t);
			});
		},
		subscribeAddressPopupOpen(t) {
			if (p(), typeof t != "function") throw q(e, "FENNEVIA_FIREFOX_ADDRESS_POPUP_LISTENER_INVALID", "firefox-address-popup-subscribe", "navigation.subscribeAddressPopupOpen");
			return f.add(t), b(() => {
				f.delete(t);
			});
		}
	});
	try {
		e.assertRequiredCapabilities(), w(), M(!1);
		let t = m().tabContainer;
		for (let n of Rr) u.push(e.subscribe(t, n, (e) => {
			if (!(i || a)) try {
				if (n === "TabAttrModified" && (G(e) && e.target !== m().selectedTab || !gi(e))) return;
				M(!0);
			} catch (e) {
				N(e, `window.gBrowser.tabContainer.${n}`);
			}
		}));
		u.push(e.subscribe(v(Br), "command", ae));
		let n = m();
		Reflect.apply(n.addTabsProgressListener, n, [F]), l = !0;
		let r = p().MutationObserver;
		c = new r(() => {
			ee("document.command.disabled");
		});
		for (let { id: e } of Object.values(Lr)) c.observe(v(e), {
			attributeFilter: ["disabled"],
			attributes: !0
		});
	} catch (n) {
		i = !0;
		let a;
		try {
			c?.disconnect();
		} catch (e) {
			a ??= e;
		}
		if (c = null, l && r) try {
			let e = G(r.gBrowser) ? r.gBrowser : null;
			e && K(e.removeTabsProgressListener) && Reflect.apply(e.removeTabsProgressListener, e, [F]);
		} catch (e) {
			a ??= e;
		}
		l = !1;
		for (let e of u.reverse()) try {
			e();
		} catch (e) {
			a ??= e;
		}
		throw r = null, a !== void 0 && t(q(e, "FENNEVIA_FIREFOX_NAVIGATION_DISPOSE_FAILED", "firefox-navigation-dispose", "window.gBrowser.removeTabsProgressListener", a)), n;
	}
	return Object.freeze({
		assertRequiredCapabilities: w,
		dispose() {
			if (i) return !1;
			i = !0;
			let t;
			try {
				c?.disconnect();
			} catch (e) {
				t ??= e;
			}
			if (c = null, l && r) try {
				let e = G(r.gBrowser) ? r.gBrowser : null;
				if (!e || !K(e.removeTabsProgressListener)) throw TypeError("FENNEVIA_FIREFOX_NAVIGATION_PROGRESS_DISPOSER_INVALID");
				Reflect.apply(e.removeTabsProgressListener, e, [F]);
			} catch (e) {
				t ??= e;
			}
			l = !1;
			for (let e of u.reverse()) try {
				e();
			} catch (e) {
				t ??= e;
			}
			if (u.length = 0, d.clear(), f.clear(), r = null, t !== void 0) throw q(e, "FENNEVIA_FIREFOX_NAVIGATION_DISPOSE_FAILED", "firefox-navigation-dispose", "window.gBrowser.removeTabsProgressListener", t);
			return !0;
		},
		navigation: oe,
		snapshot() {
			return Object.freeze({
				addressPopupSubscriberCount: f.size,
				disposed: i,
				failed: a !== null,
				revision: o,
				subscriberCount: d.size
			});
		}
	});
}
// src/app/tab-state.ts
var vi = Object.freeze([
	"playing",
	"muted",
	"blocked"
]), yi = Object.freeze([
	"camera",
	"microphone",
	"screen"
]), bi = Object.freeze([
	"blue",
	"cyan",
	"gray",
	"green",
	"orange",
	"pink",
	"purple",
	"red",
	"violet",
	"yellow"
]);
new Set(vi);
var xi = new Set(bi), Si = new Set(yi), Ci = Object.freeze([
	"blocked",
	"cancelled",
	"consumed",
	"detached",
	"unchanged"
]);
new Set(Ci);
function wi(e) {
	return typeof e == "string" && xi.has(e);
}
function Ti(e) {
	return typeof e == "string" && Si.has(e);
}
// src/firefox/tabs/support.ts
var Ei = Object.freeze([
	"TabOpen",
	"TabClose",
	"TabSelect",
	"TabMove",
	"TabPinned",
	"TabUnpinned",
	"TabRemotenessChange",
	"TabAttrModified"
]), Di = Object.freeze([
	"oop-browser-crashed",
	"oop-browser-buildid-mismatch",
	"TabMultiSelect"
]), Oi = new Set([
	"activemedia-blocked",
	"attention",
	"busy",
	"crashed",
	"image",
	"label",
	"muted",
	"multiselected",
	"pictureinpicture",
	"selected",
	"sharing",
	"soundplaying",
	"usercontextid"
]), ki = "resource://gre/modules/ContextualIdentityService.sys.mjs", Ai = /[\s"'<>\\]/u, ji = /^data:image\/(?:avif|gif|jpeg|png|vnd\.microsoft\.icon|webp|x-icon);base64,[a-z0-9+/]+={0,2}$/iu, Mi = Object.freeze({
	toolbar: "gray",
	turquoise: "cyan"
}), Ni = (e) => typeof e == "object" && !!e || typeof e == "function", Pi = (e) => typeof e == "object" && !!e, Fi = (e) => typeof e == "function", Ii = (e) => e.gBrowser, Li = (e, t) => {
	let n = Ii(e);
	return Pi(n) ? n[t] : void 0;
}, Ri = (e, t) => {
	let n = e.document;
	if (Pi(n) && Fi(n.getElementById)) return Reflect.apply(n.getElementById, n, [t]);
}, zi = (e) => Pi(e) && Fi(e.openPopup) && Fi(e.moveTo) && Fi(e.addEventListener) && Fi(e.removeEventListener), Bi = Object.freeze([
	Object.freeze({
		isAvailable: Array.isArray,
		name: "firefox.open-tabs",
		read: (e) => Li(e, "openTabs"),
		symbol: "window.gBrowser.openTabs"
	}),
	Object.freeze({
		isAvailable: Ni,
		name: "firefox.selected-tab",
		read: (e) => Li(e, "selectedTab"),
		symbol: "window.gBrowser.selectedTab"
	}),
	Object.freeze({
		isAvailable: (e) => Pi(e) && Fi(e.addEventListener) && Fi(e.removeEventListener),
		name: "firefox.tab-crash-events",
		read: Ii,
		symbol: "window.gBrowser.addEventListener.removeEventListener"
	}),
	...[
		["add-tab", "addTrustedTab"],
		["remove-tab", "removeTab"],
		["pin-tab", "pinTab"],
		["unpin-tab", "unpinTab"],
		["move-tab", "moveTabTo"],
		["adopt-tab", "adoptTab"],
		["detach-tab", "replaceTabWithWindow"],
		["translate-tab-context-menu", "translateTabContextMenu"],
		["add-to-multi-selected-tabs", "addToMultiSelectedTabs"],
		["remove-from-multi-selected-tabs", "removeFromMultiSelectedTabs"],
		["add-range-to-multi-selected-tabs", "addRangeToMultiSelectedTabs"],
		["clear-multi-selected-tabs", "clearMultiSelectedTabs"],
		["lock-clear-multi-selection-once", "lockClearMultiSelectionOnce"],
		["unlock-clear-multi-selection", "unlockClearMultiSelection"],
		["remove-multi-selected-tabs", "removeMultiSelectedTabs"],
		["toggle-mute-audio-on-multi-selected-tabs", "toggleMuteAudioOnMultiSelectedTabs"],
		["pin-multi-selected-tabs", "pinMultiSelectedTabs"],
		["unpin-multi-selected-tabs", "unpinMultiSelectedTabs"],
		["detach-tabs", "replaceTabsWithWindow"]
	].map(([e, t]) => Object.freeze({
		isAvailable: Fi,
		name: `firefox.${e}`,
		read: (e) => Li(e, t),
		symbol: `window.gBrowser.${t}`
	})),
	Object.freeze({
		isAvailable: Array.isArray,
		name: "firefox.selected-tabs",
		read: (e) => Li(e, "selectedTabs"),
		symbol: "window.gBrowser.selectedTabs"
	}),
	Object.freeze({
		isAvailable: Ni,
		name: "firefox.last-multi-selected-tab",
		read: (e) => Li(e, "lastMultiSelectedTab"),
		symbol: "window.gBrowser.lastMultiSelectedTab"
	}),
	Object.freeze({
		isAvailable: (e) => typeof e == "string" && e.length > 0 && e.length <= 2048,
		name: "firefox.new-tab-url",
		read: (e) => e.BROWSER_NEW_TAB_URL,
		symbol: "window.BROWSER_NEW_TAB_URL"
	}),
	Object.freeze({
		isAvailable: zi,
		name: "firefox.tab-context-menu",
		read: (e) => Ri(e, "tabContextMenu"),
		symbol: "document.tabContextMenu.openPopup.moveTo"
	})
]), Vi = (e) => Object.freeze(Bi.map((t) => {
	let n = !1, r;
	try {
		n = t.isAvailable(t.read(e));
	} catch (e) {
		r = e;
	}
	return Object.freeze({
		...r === void 0 ? {} : { cause: r },
		snapshot: Object.freeze({
			available: n,
			name: t.name,
			requirement: "required",
			symbol: t.symbol
		})
	});
})), Hi = (e) => {
	let t = e.snapshot();
	return Object.freeze({
		buildId: t.buildId,
		firefoxVersion: t.firefoxVersion,
		windowKind: t.windowKind
	});
}, J = (e, t, n, r, i) => new g({
	cause: i,
	code: t,
	context: Hi(e),
	phase: n,
	symbol: r
}), Ui = (e, t) => {
	if (!Pi(t) || typeof t.getAttribute != "function" || typeof t.hasAttribute != "function") throw J(e, "FENNEVIA_FIREFOX_TAB_SHAPE_INVALID", "firefox-tabs-snapshot", "MozTabbrowserTab.getAttribute");
	return t;
}, Wi = (e) => {
	if (typeof e == "string" && e.length !== 0 && (e.length <= 2048 && (e.startsWith("chrome://") || e.startsWith("resource://") || e.startsWith("moz-remote-image:")) && !Ai.test(e) || e.length <= 262144 && ji.test(e))) return e;
}, Gi = (e, t) => e.length === t.length && e.every((e, n) => {
	let r = t[n];
	return r !== void 0 && e.id === r.id && e.title === r.title && e.selected === r.selected && e.multiselected === r.multiselected && e.pinned === r.pinned && e.loading === r.loading && e.faviconUrl === r.faviconUrl && e.audio === r.audio && e.attention === r.attention && e.crashed === r.crashed && e.pictureInPicture === r.pictureInPicture && e.sharing === r.sharing && e.container?.color === r.container?.color && e.container?.label === r.container?.label;
}), Ki = (e) => {
	if (!Pi(e) || !Pi(e.detail)) return !0;
	let t = e.detail.changed;
	return !Array.isArray(t) || t.some((e) => typeof e != "string") ? !0 : t.some((e) => Oi.has(e));
}, qi = (e) => {
	if (typeof e != "string" || e.length === 0) return;
	let t = Mi[e] ?? e;
	return wi(t) ? t : void 0;
}, Ji = (e) => Ti(e) ? e : void 0, Yi = (e, t) => !Pi(e) || e.target === void 0 || e.target === t || Pi(e.target) && e.target.id === "tabContextMenu", Xi = /^tab-transfer-[A-Za-z0-9-]{8,128}$/u, Zi = (e) => {
	let t = Error(e);
	return t.name = "FenneviaTabDragCoordinatorError", Object.defineProperties(t, {
		fenneviaCode: {
			enumerable: !1,
			value: e
		},
		fenneviaPhase: {
			enumerable: !1,
			value: "firefox-tab-drag"
		}
	}), t;
};
function Qi({ createToken: e }) {
	if (typeof e != "function") throw Zi("FENNEVIA_TAB_DRAG_TOKEN_FACTORY_INVALID");
	let t = null, n = new Map(), r = null, i = (e, i) => {
		t = null, r = Object.freeze({
			id: e.id,
			outcome: i
		});
		let a = Array.from(n.values());
		n.clear();
		for (let t of a) t(e.id);
	}, a = () => {
		if (!t) return null;
		let e;
		try {
			e = t.isActive() === !0;
		} catch {
			e = !1;
		}
		return e ? t : (i(t, "cancelled"), null);
	}, o = ({ contextId: e, windowKind: t }) => {
		let n = a();
		return !n || n.sourceWindowKind !== t || typeof e != "string" || e.length === 0 ? null : n;
	};
	return Object.freeze({
		begin(n) {
			if (!n || typeof n != "object" || typeof n.sourceContextId != "string" || n.sourceContextId.length === 0 || n.sourceWindowKind !== "normal" && n.sourceWindowKind !== "private" || typeof n.pinned != "boolean" || typeof n.isActive != "function" || !n.tab || typeof n.tab != "object" || n.movingTabs !== void 0 && (!Array.isArray(n.movingTabs) || n.movingTabs.length === 0 || n.movingTabs.length > 1e3 || n.movingTabs.some((e) => !e || typeof e != "object"))) throw Zi("FENNEVIA_TAB_DRAG_SOURCE_INVALID");
			if (a()) throw Zi("FENNEVIA_TAB_DRAG_ALREADY_ACTIVE");
			let i = e();
			if (typeof i != "string" || !Xi.test(i)) throw Zi("FENNEVIA_TAB_DRAG_TOKEN_INVALID");
			r = null;
			let o = Object.freeze(Array.isArray(n.movingTabs) && n.movingTabs.length > 0 ? n.movingTabs.slice() : [n.tab]);
			return t = Object.freeze({
				id: i,
				...n,
				movingTabs: o
			}), i;
		},
		cancel(e, t) {
			let n = a();
			return !n || n.id !== e || n.sourceContextId !== t ? !1 : (i(n, "cancelled"), !0);
		},
		cancelContext(e) {
			n.delete(e);
			let r = t;
			return !r || r.sourceContextId !== e ? !1 : (i(r, "cancelled"), !0);
		},
		consume(e, r) {
			let a = t;
			return !a || a.id !== e ? !1 : (r && n.delete(r), i(a, "consumed"), !0);
		},
		inspect(e, t) {
			let r = o(e);
			if (!r) return null;
			let i = r.sourceContextId === e.contextId;
			return !i && t && n.set(e.contextId, t), Object.freeze({
				count: r.movingTabs.length,
				id: r.id,
				pinned: r.pinned,
				source: i ? "same-window" : "other-window"
			});
		},
		resolve: o,
		resolveForEnd(e, t) {
			let n = a();
			return n?.id === e && n.sourceContextId === t ? Object.freeze({
				status: "active",
				transfer: n
			}) : r?.id === e ? Object.freeze({ status: r.outcome }) : Object.freeze({ status: "missing" });
		},
		snapshot() {
			return Object.freeze({
				active: t !== null,
				activeId: t?.id ?? null,
				completedId: r?.id ?? null,
				completedOutcome: r?.outcome ?? null,
				sourceContextId: t?.sourceContextId ?? null
			});
		}
	});
}
// src/firefox/tabs/controller.ts
var $i = "tabContextMenu";
function ea({ beginNativePopupHandoff: e, boundary: t, endNativePopupHandoff: n, dragCoordinator: r, isTabDetachAllowed: i, moduleLoader: a, onError: o, window: s }) {
	if (t.assertOwnsWindow(s), !Pi(s) || typeof e != "function" || typeof n != "function" || !r || typeof r.begin != "function" || typeof r.cancel != "function" || typeof r.cancelContext != "function" || typeof r.consume != "function" || typeof r.inspect != "function" || typeof r.resolve != "function" || typeof r.resolveForEnd != "function" || typeof r.snapshot != "function" || typeof i != "function" || typeof o != "function") throw J(t, "FENNEVIA_FIREFOX_TABS_OPTIONS_INVALID", "firefox-tabs-create", "window");
	let c = s, l = !1, u = null, d = 0, f = Object.freeze([]), p = new Set(), m = new Set(), h = [], g = t.createHandleRegistry("tab"), v = null, y = null, x = !1, S = t.snapshot(), C = S.contextId, w = S.windowKind;
	if (typeof a == "function") try {
		let e = a(ki), t = Pi(e) ? e.ContextualIdentityService : void 0;
		Pi(t) && Fi(t.getPublicIdentityFromId) && (v = t);
	} catch {
		v = null;
	}
	let T = () => {
		if (l || !c) throw J(t, "FENNEVIA_FIREFOX_TABS_DISPOSED", "firefox-tabs-access", "window.gBrowser.openTabs");
		if (u) throw u;
		return t.assertOwnsWindow(c), c;
	}, E = () => {
		let e = T().gBrowser;
		if (!Pi(e)) throw J(t, "FENNEVIA_FIREFOX_TABS_CAPABILITY_MISSING", "firefox-tabs-capability", "window.gBrowser");
		return e;
	}, D = () => {
		let e = Vi(T()), n = e.find((e) => !e.snapshot.available);
		if (n) throw J(t, "FENNEVIA_FIREFOX_TABS_CAPABILITY_MISSING", "firefox-tabs-capability", n.snapshot.symbol, n.cause);
		return Object.freeze(e.map((e) => e.snapshot));
	}, O = () => {
		let e = E().openTabs;
		if (!Array.isArray(e)) throw J(t, "FENNEVIA_FIREFOX_TABS_CAPABILITY_MISSING", "firefox-tabs-snapshot", "window.gBrowser.openTabs");
		let n = e.map((e) => Ui(t, e));
		if (new Set(n).size !== n.length) throw J(t, "FENNEVIA_FIREFOX_TAB_ORDER_INVALID", "firefox-tabs-snapshot", "window.gBrowser.openTabs");
		return n;
	}, k = (e, t) => Reflect.apply(e.getAttribute, e, [t]), A = (e, t) => !!Reflect.apply(e.hasAttribute, e, [t]), j = (e) => {
		if (A(e, "activemedia-blocked")) return "blocked";
		if (A(e, "muted")) return "muted";
		if (A(e, "soundplaying")) return "playing";
	}, M = (e) => {
		let t;
		try {
			t = e.userContextId;
		} catch {
			t = void 0;
		}
		for (let n of [t, k(e, "usercontextid")]) {
			let e = Number(n);
			if (Number.isSafeInteger(e) && e > 0) return e;
		}
	}, N = (e) => {
		let t = e.classList;
		if (!Pi(t)) return;
		let n = t.contains;
		if (Fi(n)) try {
			return bi.find((e) => !!Reflect.apply(n, t, [`identity-color-${e}`]));
		} catch {
			return;
		}
	}, ee = (e) => {
		let t = M(e);
		if (t === void 0) return;
		let n;
		if (v) try {
			n = Reflect.apply(v.getPublicIdentityFromId, v, [t]);
		} catch {
			n = void 0;
		}
		let r = (Pi(n) ? qi(n.color) : void 0) ?? N(e);
		if (!r) return;
		let i = "";
		if (Pi(n) && typeof n.name == "string" && (i = n.name), i.trim().length === 0 && v && Fi(v.getUserContextLabel)) try {
			let e = Reflect.apply(v.getUserContextLabel, v, [t]);
			typeof e == "string" && (i = e);
		} catch {
			i = "";
		}
		let a = i.trim();
		return Object.freeze({
			color: r,
			label: (a.length === 0 ? "Container" : a).slice(0, 80)
		});
	}, P = (e, t) => {
		let n = String(k(e, "label") ?? "").slice(0, 256), r = Wi(k(e, "image")), i = j(e), a = ee(e), o = Ji(k(e, "sharing"));
		return Object.freeze({
			...A(e, "attention") ? { attention: !0 } : {},
			...i === void 0 ? {} : { audio: i },
			...a === void 0 ? {} : { container: a },
			...A(e, "crashed") ? { crashed: !0 } : {},
			...r === void 0 ? {} : { faviconUrl: r },
			...A(e, "pictureinpicture") ? { pictureInPicture: !0 } : {},
			...A(e, "multiselected") ? { multiselected: !0 } : {},
			id: g.register(e),
			loading: A(e, "busy"),
			pinned: A(e, "pinned"),
			selected: t === e,
			...o === void 0 ? {} : { sharing: o },
			title: n
		});
	}, F = (e) => {
		for (let n of Array.from(m)) try {
			n(e);
		} catch (e) {
			o(J(t, "FENNEVIA_FIREFOX_TABS_SUBSCRIBER_FAILED", "firefox-tabs-notify", "tabs.subscribe", e));
		}
	}, te = (e) => {
		l || F(Object.freeze({
			type: "drag-ended",
			id: e
		}));
	}, ne = () => {
		F(Object.freeze({
			revision: d,
			tabs: f,
			type: "snapshot"
		}));
	}, I = (e) => {
		let t = E(), n = O().map((e) => P(e, t.selectedTab)), r = new Set(n.map((e) => e.id));
		for (let e of Array.from(p)) r.has(e) || (g.release(e), p.delete(e));
		for (let e of r) p.add(e);
		let i = Object.freeze(n);
		return !Gi(f, i) && (f = i, d += 1, e && ne(), !0);
	}, re = (e, n) => {
		u = _(e) ? e : J(t, "FENNEVIA_FIREFOX_TABS_EVENT_FAILED", "firefox-tabs-event", `window.gBrowser.tabContainer.${n}`, e), o(u);
	}, ie = (e) => {
		T();
		let n = g.resolve(e);
		if (!O().includes(n)) throw g.release(e), p.delete(e), J(t, "FENNEVIA_FIREFOX_TAB_STALE", "firefox-tabs-action", "tab.opaque-id");
		return n;
	}, L = (e, n) => {
		let r = E(), i = r[e];
		if (typeof i != "function") throw J(t, "FENNEVIA_FIREFOX_TABS_CAPABILITY_MISSING", "firefox-tabs-action", `window.gBrowser.${e}`);
		return Reflect.apply(i, r, n);
	}, ae = (e) => A(e, "multiselected"), oe = () => {
		let e = E().selectedTabs;
		if (!Array.isArray(e)) throw J(t, "FENNEVIA_FIREFOX_TABS_CAPABILITY_MISSING", "firefox-tabs-action", "window.gBrowser.selectedTabs");
		let n = [];
		for (let t of e) Pi(t) && typeof t.hasAttribute == "function" && typeof t.getAttribute == "function" && n.push(t);
		return n;
	}, se = (e) => {
		if (!ae(e)) return [e];
		let t = A(e, "pinned"), n = new Set(oe()), r = O().filter((e) => n.has(e) && A(e, "pinned") === t);
		return r.includes(e) ? r : [e];
	}, ce = (e, t) => {
		if (e.length === 0) return [];
		let n = new Set(e), r = O(), i = r.filter((e) => !n.has(e)), a = Math.max(0, t - r.slice(0, t).filter((e) => n.has(e)).length), o = A(e[0], "pinned"), s = i.filter((e) => A(e, "pinned")).length, c = o ? Math.min(Math.max(a, 0), s) : Math.min(Math.max(a, s), i.length), l = [
			...i.slice(0, c),
			...e,
			...i.slice(c)
		];
		for (let e = 0; e < l.length; e += 1) {
			let t = l[e], n = O();
			t && n[e] !== t && L("moveTabTo", [t, {
				isUserTriggered: !0,
				tabIndex: e
			}]);
		}
		return l;
	}, le = () => {
		let e = E();
		try {
			let n = Ui(t, e.lastMultiSelectedTab);
			if (O().includes(n)) return n;
		} catch {}
		return Ui(t, e.selectedTab);
	}, ue = (e, t) => {
		let n = (e.movingTabs ?? [e.tab]).filter((n) => !Pi(n) || A(n, "pinned") !== e.pinned ? !1 : !t || t.includes(n));
		if (t) {
			let r = t.filter((e) => n.includes(e));
			return r.includes(e.tab) ? r : [];
		}
		return n.length > 0 ? n : [e.tab];
	}, de = (e) => {
		if (e === void 0) return Object.freeze({
			relatedToCurrent: !1,
			selected: !0
		});
		if (!Pi(e) || Object.keys(e).some((e) => e !== "relatedToCurrent" && e !== "selected") || e.relatedToCurrent !== void 0 && typeof e.relatedToCurrent != "boolean" || e.selected !== void 0 && typeof e.selected != "boolean") throw J(t, "FENNEVIA_FIREFOX_TAB_OPEN_OPTIONS_INVALID", "firefox-tabs-action", "tabs.open.options");
		return Object.freeze({
			relatedToCurrent: e.relatedToCurrent ?? !1,
			selected: e.selected ?? !0
		});
	}, fe = (e) => {
		if (!Pi(e) || Object.keys(e).some((e) => e !== "screenX" && e !== "screenY") || typeof e.screenX != "number" || typeof e.screenY != "number" || !Number.isFinite(e.screenX) || !Number.isFinite(e.screenY) || Math.abs(e.screenX) > 1e5 || Math.abs(e.screenY) > 1e5) throw J(t, "FENNEVIA_FIREFOX_TAB_CONTEXT_MENU_POINT_INVALID", "firefox-tabs-action", "tabs.openContextMenu.point");
		return Object.freeze({
			screenX: e.screenX,
			screenY: e.screenY
		});
	}, pe = (e) => {
		if (!Pi(e) || Object.keys(e).some((e) => e !== "cancelled" && e !== "screenX" && e !== "screenY") || typeof e.cancelled != "boolean" || typeof e.screenX != "number" || typeof e.screenY != "number" || !Number.isFinite(e.screenX) || !Number.isFinite(e.screenY) || Math.abs(e.screenX) > 1e5 || Math.abs(e.screenY) > 1e5) throw J(t, "FENNEVIA_FIREFOX_TAB_DRAG_END_OPTIONS_INVALID", "firefox-tabs-drag", "tabs.endDrag.options");
		return Object.freeze({
			cancelled: e.cancelled,
			screenX: e.screenX,
			screenY: e.screenY
		});
	}, me = (e, n) => {
		if (!Number.isSafeInteger(e) || e < 0 || e > n) throw J(t, "FENNEVIA_FIREFOX_TAB_DRAG_DROP_INDEX_INVALID", "firefox-tabs-drag", "tabs.dropDrag.index");
		return e;
	}, he = () => {
		if (T(), !y || !zi(y)) throw J(t, "FENNEVIA_FIREFOX_TABS_CAPABILITY_MISSING", "firefox-tabs-action", "document.tabContextMenu.openPopup.moveTo");
		return y;
	}, ge = () => {
		if (x) return;
		let n;
		try {
			n = e($i) === !0;
		} catch (e) {
			throw J(t, "FENNEVIA_FIREFOX_TAB_CONTEXT_MENU_HANDOFF_FAILED", "firefox-tabs-context-menu-handoff", "nativeUi.beginPopupHandoff", e);
		}
		if (!n) throw J(t, "FENNEVIA_FIREFOX_TAB_CONTEXT_MENU_HANDOFF_REJECTED", "firefox-tabs-context-menu-handoff", "nativeUi.beginPopupHandoff");
		x = !0;
	}, _e = () => {
		if (!x) return null;
		x = !1;
		try {
			return n($i), null;
		} catch (e) {
			return J(t, "FENNEVIA_FIREFOX_TAB_CONTEXT_MENU_HANDOFF_RELEASE_FAILED", "firefox-tabs-context-menu-handoff", "nativeUi.endPopupHandoff", e);
		}
	}, R = Object.freeze({
		activateKeepingMultiSelect(e) {
			let n = ie(e), r = E();
			L("lockClearMultiSelectionOnce", []);
			try {
				if (r.selectedTab !== n && (!Reflect.set(r, "selectedTab", n) || r.selectedTab !== n)) throw J(t, "FENNEVIA_FIREFOX_TAB_SELECT_REJECTED", "firefox-tabs-action", "window.gBrowser.selectedTab");
			} finally {
				try {
					L("unlockClearMultiSelection", []);
				} catch {}
			}
			I(!0);
		},
		beginDrag(e) {
			let n = ie(e);
			try {
				let e = r.snapshot();
				return e.active && e.sourceContextId === C && r.cancelContext(C), r.begin({
					isActive() {
						if (l || !c) return !1;
						try {
							return O().includes(n);
						} catch {
							return !1;
						}
					},
					movingTabs: se(n),
					pinned: A(n, "pinned"),
					sourceContextId: C,
					sourceWindowKind: w,
					tab: n
				});
			} catch (e) {
				throw J(t, "FENNEVIA_FIREFOX_TAB_DRAG_BEGIN_REJECTED", "firefox-tabs-drag", "tabs.beginDrag", e);
			}
		},
		close(e) {
			let t = ie(e);
			ae(t) ? L("removeMultiSelectedTabs", []) : L("removeTab", [t, {
				animate: !0,
				isUserTriggered: !0
			}]), I(!0);
		},
		dropDrag(e) {
			let n = O(), i = me(e, n.length), a = r.resolve({
				contextId: C,
				windowKind: w
			});
			if (!a) throw J(t, "FENNEVIA_FIREFOX_TAB_DRAG_UNAVAILABLE", "firefox-tabs-drag", "tabs.dropDrag.transfer");
			let o = n.filter((e) => A(e, "pinned")).length;
			if (a.sourceContextId === C) {
				if (!n.includes(a.tab)) throw r.cancel(a.id, C), J(t, "FENNEVIA_FIREFOX_TAB_STALE", "firefox-tabs-drag", "tabs.dropDrag.source-tab");
				let e = Math.max(n.length - 1, 0), s = a.pinned ? Math.min(Math.max(i, 0), Math.max(o - 1, 0)) : Math.min(Math.max(i, o), e), c = ue(a, n);
				if (c.length === 0) throw r.cancel(a.id, C), J(t, "FENNEVIA_FIREFOX_TAB_STALE", "firefox-tabs-drag", "tabs.dropDrag.source-tab");
				let l = s > n.indexOf(a.tab) ? s + 1 : s, u = ce(c, l), d = O(), f = d.indexOf(a.tab);
				if (f < 0 || d.length !== u.length || u.some((e, t) => d[t] !== e)) throw J(t, "FENNEVIA_FIREFOX_TAB_MOVE_REJECTED", "firefox-tabs-drag", "window.gBrowser.moveTabTo");
				let p = g.register(a.tab);
				return r.consume(a.id), I(!0), Object.freeze({
					index: f,
					kind: "moved",
					tabId: p
				});
			}
			let s = a.pinned ? Math.min(Math.max(i, 0), o) : Math.min(Math.max(i, o), n.length), c = ue(a, null), l = s, u, d = s, f, p = (e, n, r) => {
				let i;
				try {
					i = L("adoptTab", [e, {
						selectTab: r,
						tabIndex: n
					}]);
				} catch (e) {
					throw J(t, "FENNEVIA_FIREFOX_TAB_ADOPT_REJECTED", "firefox-tabs-drag", "window.gBrowser.adoptTab", e);
				}
				return Ui(t, i);
			};
			for (let e of c) {
				if (A(e, "selected") && u === void 0) {
					u = e, d = l;
					continue;
				}
				let t = p(e, l, !1);
				e === a.tab && (f = t), l += 1;
			}
			if (u) {
				let e = p(u, d, !0);
				u === a.tab && (f = e);
			}
			let m = f ?? p(a.tab, s, !0), h = O().indexOf(m);
			if (h < 0) throw J(t, "FENNEVIA_FIREFOX_TAB_ADOPT_REJECTED", "firefox-tabs-drag", "window.gBrowser.adoptTab");
			let _ = g.register(m);
			return r.consume(a.id, C), I(!0), Object.freeze({
				index: h,
				kind: "adopted",
				tabId: _
			});
		},
		endDrag(e, n) {
			if (T(), typeof e != "string" || e.length === 0 || e.length > 160) throw J(t, "FENNEVIA_FIREFOX_TAB_DRAG_ID_INVALID", "firefox-tabs-drag", "tabs.endDrag.id");
			let a = pe(n), o = r.resolveForEnd(e, C);
			if (o.status === "consumed") return "consumed";
			if (o.status === "cancelled") return "cancelled";
			if (o.status === "missing" || o.status !== "active") return "unchanged";
			if (a.cancelled) return r.cancel(e, C), "cancelled";
			let s;
			try {
				s = i() === !0;
			} catch (n) {
				throw r.cancel(e, C), J(t, "FENNEVIA_FIREFOX_TAB_DETACH_POLICY_FAILED", "firefox-tabs-drag", "browser.tabs.allowTabDetach", n);
			}
			if (!s) return r.cancel(e, C), "blocked";
			let c = O(), l = ue(o.transfer, c);
			if (l.length === 0 || !c.includes(o.transfer.tab)) return r.cancel(e, C), "unchanged";
			if (l.length >= c.length) return r.consume(e), "unchanged";
			let u = l.length > 1 ? "replaceTabsWithWindow" : "replaceTabWithWindow", d;
			try {
				d = L(u, [o.transfer.tab, {
					screenX: a.screenX,
					screenY: a.screenY,
					suppressanimation: 1
				}]);
			} catch (e) {
				throw J(t, "FENNEVIA_FIREFOX_TAB_DETACH_REJECTED", "firefox-tabs-drag", `window.gBrowser.${u}`, e);
			} finally {
				r.consume(e);
			}
			return d == null ? "unchanged" : "detached";
		},
		inspectDrag() {
			return T(), r.inspect({
				contextId: C,
				windowKind: w
			}, te);
		},
		move(e, n) {
			let r = ie(e);
			if (!Number.isSafeInteger(n) || n < 0 || n > 1e4) throw J(t, "FENNEVIA_FIREFOX_TAB_MOVE_INDEX_INVALID", "firefox-tabs-action", "tabs.move.index");
			ae(r) ? ce(se(r), n) : L("moveTabTo", [r, {
				isUserTriggered: !0,
				tabIndex: n
			}]), I(!0);
		},
		open(e) {
			let n = de(e), r = T().BROWSER_NEW_TAB_URL;
			if (typeof r != "string" || r.length === 0) throw J(t, "FENNEVIA_FIREFOX_TABS_CAPABILITY_MISSING", "firefox-tabs-action", "window.BROWSER_NEW_TAB_URL");
			let i = { inBackground: !n.selected };
			n.relatedToCurrent && (i.relatedToCurrent = !0);
			let a = Ui(t, L("addTrustedTab", [r, i]));
			if (!O().includes(a)) throw J(t, "FENNEVIA_FIREFOX_TAB_OPEN_REJECTED", "firefox-tabs-action", "window.gBrowser.addTrustedTab");
			let o = g.register(a);
			if (I(!0), n.selected && E().selectedTab !== a) throw J(t, "FENNEVIA_FIREFOX_TAB_SELECT_REJECTED", "firefox-tabs-action", "window.gBrowser.selectedTab");
			return o;
		},
		openContextMenu(e, n) {
			let r = ie(e), i = fe(n), a = he(), s = a.openPopup, c = a.moveTo;
			if (!Fi(s) || !Fi(c)) throw J(t, "FENNEVIA_FIREFOX_TABS_CAPABILITY_MISSING", "firefox-tabs-action", "document.tabContextMenu.openPopup.moveTo");
			try {
				L("translateTabContextMenu", []);
			} catch (e) {
				throw _(e) ? e : J(t, "FENNEVIA_FIREFOX_TAB_CONTEXT_MENU_TRANSLATION_FAILED", "firefox-tabs-action", "window.gBrowser.translateTabContextMenu", e);
			}
			ge();
			try {
				Reflect.apply(s, a, [
					r,
					"after_start",
					0,
					0,
					!0
				]);
			} catch (e) {
				let n = _e();
				throw n && o(n), J(t, "FENNEVIA_FIREFOX_TAB_CONTEXT_MENU_REJECTED", "firefox-tabs-action", "document.tabContextMenu.openPopup", e);
			}
			try {
				Reflect.apply(c, a, [i.screenX, i.screenY]);
			} catch (e) {
				o(J(t, "FENNEVIA_FIREFOX_TAB_CONTEXT_MENU_POSITION_FAILED", "firefox-tabs-action", "document.tabContextMenu.moveTo", e));
			}
		},
		pin(e) {
			let n = ie(e);
			if (ae(n)) L("pinMultiSelectedTabs", []), I(!0);
			else if (!A(n, "pinned")) {
				if (L("pinTab", [n]), !A(n, "pinned")) throw J(t, "FENNEVIA_FIREFOX_TAB_PIN_REJECTED", "firefox-tabs-action", "window.gBrowser.pinTab");
				I(!0);
			}
		},
		select(e) {
			let n = ie(e), r = E();
			if (r.selectedTab !== n) {
				if (!Reflect.set(r, "selectedTab", n) || r.selectedTab !== n) throw J(t, "FENNEVIA_FIREFOX_TAB_SELECT_REJECTED", "firefox-tabs-action", "window.gBrowser.selectedTab");
				I(!0);
			}
		},
		clearMultiSelect() {
			L("clearMultiSelectedTabs", []), I(!0);
		},
		selectRange(e) {
			let n = ie(e), r = E(), i = le();
			if (r.selectedTab !== i && (!Reflect.set(r, "selectedTab", i) || r.selectedTab !== i)) throw J(t, "FENNEVIA_FIREFOX_TAB_SELECT_REJECTED", "firefox-tabs-action", "window.gBrowser.selectedTab");
			L("clearMultiSelectedTabs", []), L("addRangeToMultiSelectedTabs", [i, n]), I(!0);
		},
		snapshot() {
			return T(), f;
		},
		subscribe(e) {
			if (T(), typeof e != "function") throw J(t, "FENNEVIA_FIREFOX_TABS_LISTENER_INVALID", "firefox-tabs-subscribe", "tabs.subscribe");
			return m.add(e), b(() => {
				m.delete(e);
			});
		},
		toggleMultiSelect(e) {
			let t = ie(e), n = E();
			ae(t) ? L("removeFromMultiSelectedTabs", [t]) : n.selectedTab !== t && (L("addToMultiSelectedTabs", [t]), Reflect.set(n, "lastMultiSelectedTab", t)), I(!0);
		},
		toggleMute(e) {
			let n = ie(e);
			if (ae(n)) {
				L("toggleMuteAudioOnMultiSelectedTabs", [n]), I(!0);
				return;
			}
			let r = n.toggleMuteAudio;
			if (!Fi(r)) throw J(t, "FENNEVIA_FIREFOX_TABS_CAPABILITY_MISSING", "firefox-tabs-action", "MozTabbrowserTab.toggleMuteAudio");
			Reflect.apply(r, n, []), I(!0);
		},
		unpin(e) {
			let n = ie(e);
			if (ae(n)) L("unpinMultiSelectedTabs", []), I(!0);
			else if (A(n, "pinned")) {
				if (L("unpinTab", [n]), A(n, "pinned")) throw J(t, "FENNEVIA_FIREFOX_TAB_UNPIN_REJECTED", "firefox-tabs-action", "window.gBrowser.unpinTab");
				I(!0);
			}
		}
	});
	try {
		t.assertRequiredCapabilities(), D(), I(!1);
		let e = E(), n = e.tabContainer;
		for (let e of Ei) h.push(t.subscribe(n, e, (t) => {
			if (!(l || u)) try {
				if (e === "TabAttrModified" && !Ki(t)) return;
				I(!0);
			} catch (t) {
				re(t, e);
			}
		}));
		for (let n of Di) h.push(t.subscribe(e, n, () => {
			if (!(l || u)) try {
				I(!0);
			} catch (e) {
				re(e, n);
			}
		}));
		let r = Ri(T(), "tabContextMenu");
		if (!zi(r)) throw J(t, "FENNEVIA_FIREFOX_TABS_CAPABILITY_MISSING", "firefox-tabs-capability", "document.tabContextMenu.openPopup.moveTo");
		y = r, h.push(t.subscribe(r, "popupshown", (e) => {
			l || u || !Yi(e, r) || F(Object.freeze({
				open: !0,
				type: "context-menu"
			}));
		})), h.push(t.subscribe(r, "popuphidden", (e) => {
			if (!Yi(e, r)) return;
			let t = _e();
			t && o(t), l || F(Object.freeze({
				open: !1,
				type: "context-menu"
			}));
		}));
	} catch (e) {
		l = !0, c = null;
		let n;
		try {
			r.cancelContext(C);
		} catch (e) {
			n ??= e;
		}
		for (let e of h.reverse()) try {
			e();
		} catch (e) {
			n ??= e;
		}
		try {
			g.dispose();
		} catch (e) {
			n ??= e;
		}
		throw n !== void 0 && o(J(t, "FENNEVIA_FIREFOX_TABS_DISPOSE_FAILED", "firefox-tabs-dispose", "window.gBrowser.tabContainer", n)), e;
	}
	return Object.freeze({
		assertRequiredCapabilities: D,
		dispose() {
			if (l) return !1;
			l = !0;
			let e;
			try {
				r.cancelContext(C);
			} catch (t) {
				e ??= t;
			}
			c = null;
			let n = y?.hidePopup;
			if (y && Fi(n)) try {
				Reflect.apply(n, y, []);
			} catch (t) {
				e ??= t;
			}
			let i = _e();
			i && (e ??= i), y = null, v = null;
			for (let t of h.reverse()) try {
				t();
			} catch (t) {
				e ??= t;
			}
			h.length = 0, m.clear(), p.clear(), f = Object.freeze([]);
			try {
				g.dispose();
			} catch (t) {
				e ??= t;
			}
			if (e !== void 0) throw J(t, "FENNEVIA_FIREFOX_TABS_DISPOSE_FAILED", "firefox-tabs-dispose", "window.gBrowser.tabContainer", e);
			return !0;
		},
		snapshot() {
			return Object.freeze({
				disposed: l,
				failed: u !== null,
				revision: d,
				subscriberCount: m.size,
				tabCount: f.length
			});
		},
		tabs: R
	});
}
// src/firefox/toolbar-widgets/native-support.ts
var ta = "nav-bar", na = "unified-extensions-area", ra = "fennevia.customize.layout", ia = "fennevia.customize.style", aa = "fennevia.customize.panels", oa = "fennevia.customize.", sa = "after_start", ca = Object.freeze({ capture: !0 }), la = /^rgba?\([0-9\s.,%]{1,48}\)$/u, ua = /url\(\s*"((?:[^"\\]|\\.){1,512})"\s*\)/u, da = /url\(\s*'((?:[^'\\]|\\.){1,512})'\s*\)/u, fa = /url\(\s*((?:[^"')\\]|\\.){1,512})\s*\)/u, pa = "moz-extension://", ma = "-browser-action", ha = /["'\\<>\s]/u, ga = /#([A-Za-z_][\w-]*)/gu, _a = /^(?:branding|browser|toolkit|preview)\/(?:[A-Za-z0-9_.-]+\/)*[A-Za-z0-9_.-]+\.ftl$/u, va = /^(?:[A-Za-z][\w-]*\.)?(?:label|tooltiptext\d*)$/u, ya = /%[0-9$]*[Ssd]/u, ba = Object.freeze([
	"back-button",
	"forward-button",
	"stop-reload-button",
	"home-button",
	"urlbar-container",
	"search-container",
	"downloads-button",
	"unified-extensions-button",
	"PanelUI-menu-button",
	"personal-bookmarks",
	"menubar-items",
	"tabbrowser-tabs"
]), xa = new Set(ba), Sa = new Map([
	["zoom-controls", Object.freeze([
		Object.freeze({
			fallbackLabel: "Zoom out",
			icon: "zoom-out",
			nodeId: "zoom-out-button"
		}),
		Object.freeze({
			displayLabel: !0,
			fallbackLabel: "Reset zoom",
			icon: "zoom",
			nodeId: "zoom-reset-button"
		}),
		Object.freeze({
			fallbackLabel: "Zoom in",
			icon: "zoom-in",
			nodeId: "zoom-in-button"
		})
	])],
	["edit-controls", Object.freeze([
		Object.freeze({
			fallbackLabel: "Cut",
			icon: "cut",
			nodeId: "cut-button"
		}),
		Object.freeze({
			fallbackLabel: "Copy",
			icon: "copy",
			nodeId: "copy-button"
		}),
		Object.freeze({
			fallbackLabel: "Paste",
			icon: "paste",
			nodeId: "paste-button"
		})
	])],
	["profiler-button", Object.freeze([Object.freeze({
		fallbackLabel: "Profiler",
		icon: "developer",
		nodeId: "profiler-button-button"
	}), Object.freeze({
		fallbackLabel: "Open the profiler panel",
		icon: "arrow-down",
		nodeId: "profiler-button-dropmarker"
	})])]
]), Ca = new Map([
	["bookmarks-menu-button", "bookmark"],
	["developer-button", "developer"],
	["edit-controls", "edit"],
	["firefox-view-button", "firefox-view"],
	["fullscreen-button", "fullscreen"],
	["fxa-toolbar-menu-button", "account"],
	["history-panelmenu", "history"],
	["ipprotection-button", "shield"],
	["library-button", "library"],
	["new-window-button", "new-window"],
	["print-button", "print"],
	["profiler-button", "developer"],
	["privatebrowsing-button", "private"],
	["reset-pbm-toolbar-button", "private"],
	["screenshot-button", "screenshot"],
	["sidebar-button", "sidebar"],
	["zoom-controls", "zoom"]
]), wa = Object.freeze([
	"browser/browser.ftl",
	"browser/sidebar.ftl",
	"browser/appmenu.ftl",
	"browser/screenshots.ftl"
]), Ta = new Map([
	["bookmarks-menu-button", "bookmarks-menu-button"],
	["characterencoding-button", "repair-text-encoding-button"],
	["developer-button", "toolbar-button-developer"],
	["edit-controls", "toolbar-edit-controls"],
	["email-link-button", "toolbar-button-email-link"],
	["find-button", "toolbar-button-find"],
	["fire-button", "fire-button-toolbar-button2"],
	["firefox-view-button", "toolbar-button-firefox-view-3"],
	["fullscreen-button", "appmenuitem-fullscreen"],
	["history-panelmenu", "toolbar-button-history"],
	["import-button", "browser-import-button2"],
	["library-button", "navbar-library"],
	["logins-button", "toolbar-button-logins"],
	["mini-window-button", "toolbar-button-mini-window"],
	["new-window-button", "appmenuitem-new-window"],
	["open-file-button", "toolbar-button-open-file"],
	["panic-button", "toolbar-button-forget"],
	["preferences-button", "toolbar-settings-button"],
	["print-button", "navbar-print"],
	["privatebrowsing-button", "toolbar-button-new-private-window"],
	["reset-pbm-toolbar-button", "reset-pbm-toolbar-button2"],
	["save-page-button", "toolbar-button-save-page"],
	["screenshot-button", "screenshot-toolbar-button"],
	["send-tab-button", "toolbar-button-send-tab"],
	["share-tab-button", "toolbar-button-share-tab"],
	["sidebar-button", "show-sidebars"],
	["sync-button", "toolbar-button-synced-tabs"],
	["tab-groups-button", "toolbar-button-tab-groups"],
	["zoom-controls", "toolbar-zoom-controls"]
]), Ea = new Map([
	["bookmarks-menu-button", "chrome://browser/skin/bookmark-star-on-tray.svg"],
	["characterencoding-button", "chrome://browser/skin/characterEncoding.svg"],
	["copy-button", "chrome://global/skin/icons/edit-copy.svg"],
	["cut-button", "chrome://browser/skin/edit-cut.svg"],
	["developer-button", "chrome://global/skin/icons/developer.svg"],
	["email-link-button", "chrome://browser/skin/mail.svg"],
	["find-button", "chrome://global/skin/icons/search-glass.svg"],
	["fire-button", "chrome://browser/skin/flame.svg"],
	["firefox-view-button", "chrome://browser/skin/firefox-view.svg"],
	["fullscreen-button", "chrome://browser/skin/fullscreen.svg"],
	["ipprotection-button", "chrome://browser/content/ipprotection/assets/states/ipprotection-off.svg"],
	["library-button", "chrome://browser/skin/library.svg"],
	["logins-button", "chrome://browser/skin/login.svg"],
	["mini-window-button", "chrome://browser/content/miniwindow/assets/mini-window.svg"],
	["new-window-button", "chrome://browser/skin/window.svg"],
	["open-file-button", "chrome://browser/skin/open.svg"],
	["panic-button", "chrome://browser/skin/forget.svg"],
	["paste-button", "chrome://browser/skin/edit-paste.svg"],
	["preferences-button", "chrome://global/skin/icons/settings.svg"],
	["print-button", "chrome://global/skin/icons/print.svg"],
	["profiler-button-button", "chrome://devtools/skin/images/tool-profiler.svg"],
	["profiler-button-dropmarker", "chrome://global/skin/icons/arrow-down.svg"],
	["privatebrowsing-button", "chrome://browser/skin/privateBrowsing.svg"],
	["reset-pbm-toolbar-button", "chrome://browser/skin/flame.svg"],
	["save-page-button", "chrome://browser/skin/save.svg"],
	["screenshot-button", "chrome://browser/skin/screenshot.svg"],
	["share-tab-button", "chrome://browser/skin/share.svg"],
	["sidebar-button", "chrome://browser/skin/sidebar-collapsed.svg"],
	["sync-button", "chrome://browser/skin/synced-tabs.svg"],
	["tab-groups-button", "chrome://browser/skin/tabbrowser/tab-groups.svg"],
	["zoom-in-button", "chrome://global/skin/icons/plus.svg"],
	["zoom-out-button", "chrome://global/skin/icons/minus.svg"]
]), Da = (e, t) => e === "send-tab-button" ? Number.parseInt(t.split(".", 1)[0] ?? "", 10) >= 154 ? "chrome://browser/skin/send-tab.svg" : "chrome://browser/skin/send-tab-20.svg" : Ea.get(e) ?? "", Y = (e) => typeof e == "object" && !!e, X = (e) => typeof e == "function", Oa = (e) => Y(e) && X(e.getAttribute), ka = (e) => Y(e) && X(e.hidePopup) && X(e.moveToAnchor), Aa = (e) => ka(e) && X(e.openPopup), ja = (e, t) => typeof e == "string" ? e.slice(0, t) : "", Ma = (e) => {
	let t = e.trim();
	return la.test(t) ? t : "";
}, Na = (e) => {
	let t = e.CustomizableUI;
	return !Y(t) || !X(t.getWidgetIdsInArea) || !X(t.getWidget) || !X(t.addListener) || !X(t.removeListener) ? null : t;
}, Pa = (e) => {
	let t = e.Services;
	if (!Y(t)) return null;
	let n = t.prefs;
	return !Y(n) || !X(n.addObserver) || !X(n.clearUserPref) || !X(n.getStringPref) || !X(n.removeObserver) || !X(n.setStringPref) ? null : n;
}, Fa = (e, t) => {
	try {
		let n = Reflect.apply(e.getStringPref, e, [t, ""]);
		return typeof n == "string" && n.length <= 16384 ? n : "";
	} catch {
		return "";
	}
}, Ia = (e) => {
	try {
		let t = e.AREA_ADDONS;
		return typeof t == "string" && t !== "" ? t : na;
	} catch {
		return na;
	}
}, La = (e, t) => {
	if (X(e.isWebExtensionWidget)) try {
		return Reflect.apply(e.isWebExtensionWidget, e, [t]) === !0;
	} catch {}
	return t.endsWith(ma);
}, Ra = (e) => {
	let t = e.PanelUI;
	return !Y(t) || !X(t.showSubView) ? null : t.showSubView;
}, za = Object.freeze([
	Object.freeze({
		isAvailable: (e) => e !== null,
		name: "toolbar-widgets.customizable-ui",
		read: (e) => Na(e),
		requirement: "optional",
		symbol: "window.CustomizableUI.getWidgetIdsInArea.getWidget.addListener.removeListener"
	}),
	Object.freeze({
		isAvailable: (e) => e !== null,
		name: "toolbar-widgets.panel-ui-sub-view",
		read: (e) => Ra(e),
		requirement: "optional",
		symbol: "window.PanelUI.showSubView"
	}),
	Object.freeze({
		isAvailable: (e) => e !== null,
		name: "toolbar-widgets.prefs",
		read: (e) => Pa(e),
		requirement: "optional",
		symbol: "window.Services.prefs.getStringPref.setStringPref.clearUserPref.addObserver.removeObserver"
	}),
	Object.freeze({
		isAvailable: (e) => Y(e) && X(e.addEventListener) && X(e.removeEventListener) && X(e.getElementById),
		name: "toolbar-widgets.document-events",
		read: (e) => e.document,
		requirement: "required",
		symbol: "document.addEventListener.removeEventListener.getElementById"
	})
]), Ba = (e) => Object.freeze(za.map((t) => {
	let n = !1, r;
	try {
		n = t.isAvailable(t.read(e));
	} catch (e) {
		r = e;
	}
	return Object.freeze({
		...r === void 0 ? {} : { cause: r },
		snapshot: Object.freeze({
			available: n,
			name: t.name,
			requirement: t.requirement,
			symbol: t.symbol
		})
	});
})), Va = (e) => {
	let t = e.snapshot();
	return Object.freeze({
		buildId: t.buildId,
		firefoxVersion: t.firefoxVersion,
		windowKind: t.windowKind
	});
}, Z = (e, t, n, r, i) => new g({
	cause: i,
	code: t,
	context: Va(e),
	phase: n,
	symbol: r
}), Ha = (e) => {
	if (e.startsWith("customizableui-special-")) {
		let t = /^customizableui-special-(spring|spacer|separator)/u.exec(e);
		return t ? t[1] : null;
	}
	return e === "spring" || e === "spacer" || e === "separator" ? e : e === "vertical-spacer" ? "spacer" : null;
}, Ua = (e, t) => {
	if (!e) return "";
	try {
		let n = e[t];
		return typeof n == "string" ? n : "";
	} catch {
		return "";
	}
}, Wa = (e, t) => {
	let n = e.document;
	if (Y(n) && X(n.getElementById)) return Reflect.apply(n.getElementById, n, [t]);
}, Ga = (e, t) => {
	if (X(e.querySelector)) try {
		return Reflect.apply(e.querySelector, e, [t]);
	} catch {
		return;
	}
}, Ka = (e, t) => {
	try {
		let n = Reflect.apply(e.getAttribute, e, [t]);
		return typeof n == "string" ? n : "";
	} catch {
		return "";
	}
}, qa = (e) => {
	if (e === "" || e === "none") return "";
	let t = ua.exec(e);
	if (t) return t[1].replace(/\\(.)/gu, "$1");
	let n = da.exec(e);
	if (n) return n[1].replace(/\\(.)/gu, "$1");
	let r = fa.exec(e);
	return r ? r[1].replace(/\\(.)/gu, "$1") : "";
}, Ja = (e, t) => e === "" || e.length > 512 || ha.test(e) ? !1 : t === "extension" ? e.startsWith(pa) : e.startsWith("chrome://") || e.startsWith("resource://"), Ya = (e) => {
	if (Oa(e)) return e;
	if (Array.isArray(e)) {
		let t = e[0];
		return Oa(t) ? t : null;
	}
	if (!Y(e)) return null;
	let t = e[0];
	if (Oa(t)) return t;
	if (X(e.item)) try {
		let t = Reflect.apply(e.item, e, [0]);
		return Oa(t) ? t : null;
	} catch {
		return null;
	}
	return null;
}, Xa = (e) => {
	if (!Y(e)) return "";
	try {
		let t = e.listStyleImage;
		if (typeof t == "string" && t !== "") {
			let e = qa(t);
			if (e) return e;
		}
	} catch {}
	if (X(e.getPropertyValue)) try {
		let t = Reflect.apply(e.getPropertyValue, e, ["list-style-image"]);
		if (typeof t == "string") return qa(t);
	} catch {
		return "";
	}
	return "";
}, Za = (e) => {
	try {
		let t = e.style, n = Xa(t);
		if (n) return n;
	} catch {}
	return "";
}, Qa = (e) => {
	if (typeof e != "string" || e === "") return [];
	let t = [];
	ga.lastIndex = 0;
	for (let n of e.matchAll(ga)) {
		let e = n[1];
		e && t.push(e);
	}
	return t;
}, $a = (e, t, n = []) => {
	if (!Y(e)) return;
	let r;
	try {
		r = e.selectorText;
	} catch {
		r = void 0;
	}
	let i = Qa(r), a = i.length > 0 ? i : n, o = Za(e);
	if (o && Ja(o, "builtin")) for (let e of a) t.set(e, o);
	let s;
	try {
		s = e.cssRules;
	} catch {
		s = void 0;
	}
	if (Y(s) && typeof s.length == "number") {
		let e = s.length;
		for (let n = 0; n < e; n += 1) $a(s[n], t, a);
	}
}, eo = (e, t) => {
	if (Array.isArray(e) || Y(e)) return e[t];
}, to = (e, t) => {
	if (Array.isArray(e)) {
		for (let n of e) if (Y(n) && n.name === t && typeof n.value == "string") return n.value;
		return "";
	}
	if (!Y(e)) return "";
	if (typeof e.length == "number" && e.length > 0) {
		let n = e.length;
		for (let r = 0; r < n; r += 1) {
			let n = e[r];
			if (Y(n) && n.name === t && typeof n.value == "string") return n.value;
		}
	}
	let n = e[t];
	return typeof n == "string" ? n : "";
}, no = (e, t) => {
	let n = eo(e, 0);
	if (!Y(n)) return "";
	let r = to(n.attributes, "label") || to(n.attributes, "tooltiptext"), i = typeof n.value == "string" ? n.value : "", a = r || i;
	return !a || a === t ? "" : ja(a, 200);
}, ro = (e, t) => {
	if (X(e.formatMessagesSync)) try {
		let n = no(Reflect.apply(e.formatMessagesSync, e, [[{ id: t }]]), t);
		if (n) return n;
	} catch {}
	if (!X(e.formatValueSync)) return "";
	try {
		let n = Reflect.apply(e.formatValueSync, e, [t]);
		return typeof n != "string" || n === "" || n === t ? "" : ja(n, 200);
	} catch {
		return "";
	}
}, io = (e) => e.length > 0 && e.length <= 128 && !e.includes("..") && _a.test(e), ao = (e) => {
	let t = [], n = new Set(), r = (e) => {
		let r = e.trim();
		n.has(r) || !io(r) || t.length >= 48 || (n.add(r), t.push(r));
	};
	for (let e of wa) r(e);
	if (!X(e.querySelectorAll)) return t;
	try {
		let t = Reflect.apply(e.querySelectorAll, e, ["link[rel=\"localization\"]"]), n = Array.isArray(t) || Y(t) && typeof t.length == "number" ? t.length : 0;
		for (let e = 0; e < n; e += 1) {
			let n = eo(t, e);
			Oa(n) && r(Ka(n, "href"));
		}
	} catch {}
	return t;
}, oo = (e, t = "") => t && (e === t || e.startsWith(`${t}.`)) ? !0 : va.test(e), so = (e, t, n = "") => !e || oo(e, n) || ya.test(e) ? "" : ja(e, t), co = (e) => e.isConnected === !0, lo = (e) => {
	let t = Ga(e, ".unified-extensions-item-action-button");
	return Oa(t) ? t : null;
}, uo = (e) => {
	let t = "", n = e.style;
	if (Y(n) && X(n.getPropertyValue)) try {
		let e = Reflect.apply(n.getPropertyValue, n, ["--webextension-toolbar-image"]);
		typeof e == "string" && (t = e);
	} catch {
		t = "";
	}
	t ||= Ka(e, "style");
	let r = qa(t);
	return Ja(r, "extension") ? r : "";
}, fo = (e) => {
	let t = ja(Ka(e, "badge"), 8), n = "", r = "", i = Ka(e, "badgeStyle"), a = /background-color:\s*([^;]{1,64})/u.exec(i);
	a && (n = Ma(a[1]));
	let o = /(?:^|;)\s*color:\s*([^;]{1,64})/u.exec(i);
	return o && (r = Ma(o[1])), Object.freeze({
		background: n,
		text: t,
		textColor: r
	});
}, po = (e) => {
	let t = Ga(e, ".unified-extensions-item-name");
	if (Y(t) && typeof t.textContent == "string") {
		let e = t.textContent.trim();
		if (e) return ja(e, 200);
	}
	return "";
}, mo = (e) => e.disabled === !0 || Ka(e, "disabled") === "true", ho = "fxa-toolbar-menu-button", go = "PanelUI-fxa", _o = "alltabs-button", vo = "alltabs-button", yo = "library-button", bo = "appMenu-libraryView";
function xo({ boundary: e, getWindowOrNull: t, isDisposed: n, onActionDelta: r, popupListeners: i, registry: a, requireProjectHost: o, requireWindow: s }) {
	let c = null, l = "", u = null, d = "", f = null, p = (e, t) => {
		let n = Object.freeze({
			handle: e,
			open: t,
			type: "widget-popup"
		});
		for (let e of Array.from(i)) e(n);
	}, m = (e) => {
		let n = u;
		if (!n) return;
		u = null;
		let r = t();
		if (r && X(r.clearTimeout)) try {
			Reflect.apply(r.clearTimeout, r, [n.timeoutHandle]);
		} catch {}
		n.resolve(e);
	}, h = (e) => {
		let n = f;
		if (!n) return;
		f = null;
		let r = t();
		if (n.timeoutHandle !== void 0 && r && X(r.clearTimeout)) try {
			Reflect.apply(r.clearTimeout, r, [n.timeoutHandle]);
		} catch {}
		n.resolve(e);
	}, g = () => {
		if (!c) return;
		let e = l;
		c = null, l = "", p(e, !1);
	}, v = (e, t) => {
		g(), c = e, l = t, p(t, !0);
	}, y = (e) => Y(e) ? Y(e.originalTarget) ? e.originalTarget : Y(e.target) ? e.target : null : null, b = (e, t) => {
		if (t === e) return !0;
		if (!X(e.contains)) return !1;
		try {
			return Reflect.apply(e.contains, e, [t]) === !0;
		} catch {
			return !1;
		}
	}, x = (e) => u !== null && e.id === "customizationui-widget-panel" && (!u.anchor || b(u.anchor, e.anchorNode)), S = (e) => {
		if (n()) return;
		let t = y(e);
		if (t && ka(t)) {
			if (x(t)) {
				let e = d;
				m(!0), d = "", v(t, e);
			} else if (f) {
				let e = t.anchorNode;
				if (b(f.anchor, e)) {
					let { handle: e, host: n, reanchor: r } = f;
					if (r) try {
						Reflect.apply(t.moveToAnchor, t, [
							n,
							sa,
							0,
							0
						]);
					} catch {}
					v(t, e), h(!0);
				}
			}
		}
	}, C = (e) => {
		if (n()) return;
		let t = y(e);
		t && (c && t === c ? g() : x(t) && (m(!1), d = ""));
	}, w = (e, t) => {
		let n = s();
		return m(!1), new Promise((r) => {
			let i = {
				anchor: t,
				resolve: r,
				timeoutHandle: void 0
			};
			u = i, d = e;
			let a = () => {
				u === i && (u = null, d = "", r(!1));
			}, o = n.setTimeout;
			X(o) ? i.timeoutHandle = Reflect.apply(o, n, [a, 800]) : queueMicrotask(a);
		});
	}, T = (e, t, n, r = !0) => {
		let i = s();
		return h(!1), new Promise((a) => {
			let o = {
				anchor: n,
				handle: e,
				host: t,
				reanchor: r,
				resolve: a,
				timeoutHandle: void 0
			};
			f = o;
			let s = () => {
				f === o && (f = null, a(!1));
			}, c = i.setTimeout;
			X(c) ? o.timeoutHandle = Reflect.apply(c, i, [s, 800]) : queueMicrotask(s);
		});
	}, E = () => {
		let e = c;
		if (e) try {
			Reflect.apply(e.hidePopup, e, []);
		} catch {
			g();
		}
	}, D = (e) => {
		try {
			e.open === !0 && (e.open = !1);
		} catch {}
	}, O = (e, t) => {
		if (Y(e) && X(e.stopPropagation) && (e.type === "click" || e.type === "keypress" || e.type === "mousedown")) return e;
		let n = s(), r = n.MouseEvent;
		if (X(r)) try {
			let e = Reflect.construct(r, ["click", Object.freeze({
				bubbles: !0,
				button: 0,
				cancelable: !0,
				view: n
			})]);
			if (Y(e) && X(e.stopPropagation)) return e;
		} catch {}
		return Object.freeze({
			button: 0,
			stopPropagation() {},
			target: t,
			type: "click",
			view: n
		});
	}, k = (e, t, n, r) => {
		let i = s(), a = i.PanelUI, o = Ra(i), c = lo(e);
		if (!Y(a) || !o || !c || !co(c) || mo(c) || c.ownerDocument !== i.document || !X(c.dispatchEvent) || !X(i.MouseEvent)) return;
		let l = Reflect.construct(i.MouseEvent, ["command", {
			bubbles: !0,
			cancelable: !0,
			view: i,
			button: 0,
			altKey: n.altKey === !0,
			ctrlKey: n.ctrlKey === !0,
			metaKey: n.metaKey === !0,
			shiftKey: n.shiftKey === !0
		}]), u = !1, d = (...e) => {
			if (e[0] !== t || e[2] !== l) return Reflect.apply(o, a, e);
			if (!u) return u = !0, r();
		};
		try {
			a.showSubView = d, Reflect.apply(c.dispatchEvent, c, [l]);
		} finally {
			a.showSubView === d && (a.showSubView = o);
		}
	}, A = async (t, n, r, i, a) => {
		let o = "window.PanelUI.showSubView", c = s(), l = Ra(c);
		if (!l || !Y(c.PanelUI)) throw Z(e, "FENNEVIA_FIREFOX_TOOLBAR_WIDGETS_CAPABILITY_MISSING", "firefox-toolbar-widgets-action", o);
		let u;
		try {
			let e = () => {
				u = w(t, a ? n : void 0);
				let e = Reflect.apply(l, c.PanelUI, [
					r,
					n,
					i
				]);
				return Promise.resolve(e).catch(() => {}), e;
			};
			a ? k(a, r, i, e) : e();
		} catch (t) {
			throw u && (m(!1), d = ""), Z(e, "FENNEVIA_FIREFOX_TOOLBAR_WIDGETS_ACTION_FAILED", "firefox-toolbar-widgets-action", o, t);
		}
		return u ?? !1;
	}, j = (e) => {
		if (Ka(e, "type") !== "menu") return null;
		let t = Ga(e, "menupopup");
		return Aa(t) ? t : null;
	}, M = async (t, n, r, i) => {
		let a = T(t, n, n, !1);
		try {
			Reflect.apply(r.openPopup, r, [n, Object.freeze({
				position: sa,
				triggerEvent: i
			})]);
		} catch (t) {
			throw h(!1), Z(e, "FENNEVIA_FIREFOX_TOOLBAR_WIDGETS_ACTION_FAILED", "firefox-toolbar-widgets-action", "XULPopupElement.openPopup", t);
		}
		return await a;
	}, N = async (t, n, r, i) => {
		let a = s(), o = a.gSync, c = a.PanelUI, l = Ra(a);
		if (!Y(o) || !X(o.toggleAccountPanel) || !Y(c) || !l) throw Z(e, "FENNEVIA_FIREFOX_TOOLBAR_WIDGETS_CAPABILITY_MISSING", "firefox-toolbar-widgets-action", "window.gSync.toggleAccountPanel.PanelUI.showSubView");
		let u = (...e) => {
			let t = [...e];
			return t[0] === go && t[1] === r && (t[1] = n), Reflect.apply(l, c, t);
		};
		try {
			c.showSubView = u;
		} catch (t) {
			throw Z(e, "FENNEVIA_FIREFOX_TOOLBAR_WIDGETS_ACTION_FAILED", "firefox-toolbar-widgets-action", "window.PanelUI.showSubView.route-account-anchor", t);
		}
		let f = w(t);
		try {
			let e = Reflect.apply(o.toggleAccountPanel, o, [r, i]);
			await Promise.resolve(e);
		} catch (t) {
			throw m(!1), d = "", _(t) ? t : Z(e, "FENNEVIA_FIREFOX_TOOLBAR_WIDGETS_ACTION_FAILED", "firefox-toolbar-widgets-action", "window.gSync.toggleAccountPanel", t);
		} finally {
			c.showSubView === u && (c.showSubView = l);
		}
		return await f;
	}, ee = async (t, n, r) => {
		let i = s().gTabsPanel;
		if (!Y(i) || !X(i.init) || !X(i.showAllTabsPanel)) throw Z(e, "FENNEVIA_FIREFOX_TOOLBAR_WIDGETS_CAPABILITY_MISSING", "firefox-toolbar-widgets-action", "window.gTabsPanel.init.showAllTabsPanel");
		let a;
		try {
			Reflect.apply(i.init, i, []), a = i.allTabsButton, i.allTabsButton = n;
		} catch (t) {
			throw Z(e, "FENNEVIA_FIREFOX_TOOLBAR_WIDGETS_ACTION_FAILED", "firefox-toolbar-widgets-action", "window.gTabsPanel.init.allTabsButton", t);
		}
		let o = w(t);
		try {
			Reflect.apply(i.showAllTabsPanel, i, [r, vo]);
		} catch (t) {
			throw m(!1), d = "", Z(e, "FENNEVIA_FIREFOX_TOOLBAR_WIDGETS_ACTION_FAILED", "firefox-toolbar-widgets-action", "window.gTabsPanel.showAllTabsPanel", t);
		} finally {
			i.allTabsButton = a;
		}
		return await o;
	}, P = (t) => {
		if (X(t.doCommand)) try {
			Reflect.apply(t.doCommand, t, []);
			return;
		} catch {}
		let n = s().CustomEvent;
		if (!X(n) || !X(t.dispatchEvent)) throw Z(e, "FENNEVIA_FIREFOX_TOOLBAR_WIDGETS_CAPABILITY_MISSING", "firefox-toolbar-widgets-action", "toolbar-widgets.node-command");
		let r = Reflect.construct(n, ["command", Object.freeze({
			bubbles: !0,
			cancelable: !0
		})]);
		Reflect.apply(t.dispatchEvent, t, [r]);
	}, F = (t) => {
		let n = Na(s()), r = typeof t.id == "string" ? t.id : "", i = r.endsWith(ma);
		if (!n || !r) return !i && null;
		i ||= La(n, r);
		try {
			let a = Reflect.apply(n.getWidget, n, [r]);
			if (Y(a) && (i ||= a.webExtension === !0, a.showInPrivateBrowsing === !1 && e.snapshot().windowKind === "private")) return !1;
			if (Y(a) && typeof a.viewId == "string" && a.viewId) return {
				id: a.viewId,
				extension: i
			};
			if (i) return !1;
			let o = t.parentElement, s = Y(o) && typeof o.id == "string" ? o.id : "";
			if (s && r === `${s}-dropmarker`) {
				let e = Reflect.apply(n.getWidget, n, [s]);
				if (Y(e) && e.type === "button-and-view" && typeof e.viewId == "string") return {
					id: e.viewId,
					extension: !1
				};
			}
		} catch {
			return !i && null;
		}
		return null;
	};
	return Object.freeze({
		dispose() {
			let e = c;
			if (m(!1), d = "", h(!1), c = null, l = "", e) try {
				Reflect.apply(e.hidePopup, e, []);
			} catch {}
		},
		invoke: async (t, n, i) => {
			if (typeof t != "string" || t === "") throw Z(e, "FENNEVIA_FIREFOX_TOOLBAR_WIDGETS_HANDLE_INVALID", "firefox-toolbar-widgets-action", "toolbar-widgets.handle");
			let s = o(n), u = a.resolve(t);
			if (!co(u)) throw Z(e, "FENNEVIA_FIREFOX_TOOLBAR_WIDGETS_HANDLE_STALE", "firefox-toolbar-widgets-action", "toolbar-widgets.native-node");
			let d = O(i, s);
			r(1);
			try {
				if (c && l === t) return E(), !0;
				E(), D(s);
				let n = typeof u.id == "string" ? u.id : "";
				if (n === ho) return await N(t, s, u, d);
				if (n === yo) return await A(t, s, bo, d);
				if (n === _o) return await ee(t, s, d);
				let r = F(u);
				if (r === !1) return !1;
				if (r?.id) return await A(t, s, r.id, d, r.extension ? u : void 0);
				let i = j(u);
				if (i) return await M(t, s, i, d);
				let a = T(t, s, u);
				try {
					P(u);
				} catch (t) {
					throw h(!1), _(t) ? t : Z(e, "FENNEVIA_FIREFOX_TOOLBAR_WIDGETS_ACTION_FAILED", "firefox-toolbar-widgets-action", "toolbar-widgets.node-command", t);
				}
				return await a;
			} finally {
				r(-1);
			}
		},
		onPopupHidden: C,
		onPopupShown: S
	});
}
// src/firefox/toolbar-widgets/native-widget-reader.ts
function So(e, t, n, r) {
	let i = null, a, o = (e, t, n) => r && (n ? n.showInPrivateBrowsing === !1 : t.endsWith("-browser-action") || La(e, t)), s = (e, t) => {
		try {
			let n = Reflect.apply(e.getWidget, e, [t]);
			return Y(n) ? n : null;
		} catch {
			return null;
		}
	}, c = (t) => {
		let n = e().gNavToolbox;
		if (!Y(n)) return null;
		let r = n.palette;
		if (!Y(r) || !X(r.getElementsByAttribute)) return null;
		try {
			return Ya(Reflect.apply(r.getElementsByAttribute, r, ["id", t]));
		} catch {
			return null;
		}
	}, l = (t) => {
		let n = Wa(e(), t);
		return Oa(n) ? n : c(t);
	}, u = () => {
		if (a !== void 0) return a;
		a = null;
		let t = e();
		if (!X(t.Localization)) return null;
		let n = t.document, r = Y(n) ? ao(n) : [...wa];
		try {
			let e = Reflect.construct(t.Localization, [r, !0]);
			return !Y(e) || !X(e.formatMessagesSync) && !X(e.formatValueSync) ? null : (a = e, e);
		} catch {
			return null;
		}
	}, d = (t) => {
		if (!t) return "";
		let n = u();
		if (n) {
			let e = ro(n, t);
			if (e) return e;
		}
		let r = e().document;
		if (!Y(r)) return "";
		let i = r.l10n;
		return Y(i) ? ro(i, t) : "";
	}, f = (e, t, n) => {
		if (!X(e.getLocalizedProperty)) return "";
		try {
			let r = Reflect.apply(e.getLocalizedProperty, e, [t, n]);
			return typeof r != "string" || r === "" ? "" : so(r, 200, t);
		} catch {
			return "";
		}
	}, p = (e, t, n, r, i) => {
		let a = r ? so(Ka(r, "label") || Ua(r, "label"), 200, t) : "", o = r ? so(Ka(r, "title") || Ua(r, "title"), 200, t) : "", s = r ? so(Ka(r, "tooltiptext") || Ua(r, "tooltiptext"), 200, t) : "", c = so(Ua(n, "label"), 200, t), l = so(Ua(n, "tooltiptext"), 200, t), u = r ? d(Ka(r, "data-l10n-id")) : "", p = d(Ta.get(t) ?? "");
		return a || o || c || u || p || f(e, t, "label") || s || l || f(e, t, "tooltiptext") || (i ? "Extension" : "Toolbar item");
	}, m = (e, t, n, r) => {
		let i = n ? so(Ka(n, "tooltiptext") || Ua(n, "tooltiptext"), 300, e) : "", a = n ? so(Ka(n, "title") || Ua(n, "title"), 300, e) : "", o = so(Ua(t, "tooltiptext"), 300, e);
		return i || a || o || r;
	}, h = () => {
		let t = new Map(), n = e().document;
		if (!Y(n)) return t;
		let r = n.styleSheets;
		if (!Y(r) || typeof r.length != "number") return t;
		let i = r.length;
		for (let e = 0; e < i; e += 1) {
			let n;
			try {
				n = r[e];
			} catch {
				continue;
			}
			if (!Y(n)) continue;
			let i;
			try {
				i = n.cssRules;
			} catch {
				continue;
			}
			if (!Y(i) || typeof i.length != "number") continue;
			let a = i.length;
			for (let e = 0; e < a; e += 1) $a(i[e], t);
		}
		return t;
	}, g = (e) => (i ||= h(), i.get(e) ?? ""), _ = (t) => {
		let n = e();
		if (!X(n.getComputedStyle)) return "";
		let r = [t], i = Ga(t, "toolbarbutton");
		Oa(i) && r.unshift(i);
		for (let e of r) try {
			let t = Xa(Reflect.apply(n.getComputedStyle, n, [e]));
			if (Ja(t, "builtin")) return t;
		} catch {}
		return "";
	}, v = (e, t) => {
		if (t) {
			let e = _(t);
			if (e) return e;
		}
		let r = g(e);
		if (r) return r;
		let i = Da(e, n);
		return Ja(i, "builtin") ? i : "";
	}, y = (e, t, n, r = !0) => {
		let i = n?.webExtension === !0 || La(e, t), a = r ? l(t) : null, o = r ? p(e, t, n, a, i) : i ? "Extension" : "Toolbar item", s = "";
		if (i && a) {
			let e = lo(a);
			s = e ? uo(e) : "";
		} else !i && r && (s = v(t, a));
		return Object.freeze({
			badgeBackground: "",
			badgeText: "",
			badgeTextColor: "",
			disabled: !0,
			handle: "",
			icon: i ? "extension" : Ca.get(t) ?? "generic",
			iconUrl: s,
			kind: i ? "extension-action" : "built-in",
			label: o,
			missing: !0,
			parts: Object.freeze([]),
			tooltip: m(t, n, a, o)
		});
	}, b = (e, n, r) => {
		let i = Sa.get(n);
		if (!i) return Object.freeze([]);
		let a = [];
		for (let e of i) {
			let t = Ga(r, `#${e.nodeId}`);
			if (!Oa(t) || !co(t)) return null;
			a.push(Object.freeze({
				node: t,
				specification: e
			}));
		}
		return Object.freeze(a.map(({ node: n, specification: i }) => {
			let a = so(Ka(n, "label") || Ua(n, "label"), 200, i.nodeId), o = p(e, i.nodeId, null, n, !1) || i.fallbackLabel;
			return Object.freeze({
				disabled: mo(r) || mo(n),
				handle: t(n),
				icon: i.icon,
				iconUrl: v(i.nodeId, n),
				kind: "built-in",
				label: o,
				tooltip: m(i.nodeId, null, n, o),
				valueText: i.displayLabel ? a : ""
			});
		}));
	};
	return {
		readWidgetEntryForId: (n, r, i) => {
			let a = n.has(i), c = a ? s(r, i) : null;
			if (!a || o(r, i, c)) return Object.freeze({
				node: null,
				widget: y(r, i, null, !1)
			});
			let l = Wa(e(), i);
			if (!Oa(l) || !co(l)) return Object.freeze({
				node: null,
				widget: y(r, i, c)
			});
			let u = c?.webExtension === !0 || La(r, i), d = u ? Object.freeze([]) : b(r, i, l);
			if (d === null) return Object.freeze({
				node: l,
				widget: y(r, i, c)
			});
			let f = t(l);
			if (u) {
				let e = lo(l), t = e ? fo(e) : Object.freeze({
					background: "",
					text: "",
					textColor: ""
				}), n = po(l) || p(r, i, c, l, !0);
				return Object.freeze({
					node: l,
					widget: Object.freeze({
						badgeBackground: t.background,
						badgeText: t.text,
						badgeTextColor: t.textColor,
						disabled: mo(e || l),
						handle: f,
						icon: "extension",
						iconUrl: e ? uo(e) : "",
						kind: "extension-action",
						label: n,
						missing: !1,
						parts: Object.freeze([]),
						tooltip: m(i, c, l, n)
					})
				});
			}
			let h = p(r, i, c, l, !1);
			return Object.freeze({
				node: l,
				widget: Object.freeze({
					badgeBackground: "",
					badgeText: "",
					badgeTextColor: "",
					disabled: mo(l),
					handle: f,
					icon: Ca.get(i) ?? "generic",
					iconUrl: v(i, l),
					kind: "built-in",
					label: h,
					missing: !1,
					parts: d,
					tooltip: m(i, c, l, h)
				})
			});
		},
		paletteEntryForWidgetId: (e, t) => {
			let n = s(e, t);
			if (o(e, t, n)) return null;
			let r = n?.webExtension === !0 || La(e, t), i = l(t), a = r && i ? lo(i) : null, c = r ? a ? uo(a) : "" : v(t, i), u = (r && i && co(i) ? po(i) : "") || p(e, t, n, i, r);
			return Object.freeze({
				featureGroup: "",
				icon: r ? "extension" : Ca.get(t) ?? "generic",
				iconUrl: c,
				kind: r ? "extension-action" : "built-in",
				label: u
			});
		},
		dispose() {
			i = null, a = null;
		}
	};
}
// src/firefox/customize-layout/contracts.ts
var Co = Object.freeze(["row", "column"]), wo = Object.freeze(["none", "standard"]), To = Object.freeze([
	"center",
	"expanded",
	"padding"
]), Eo = Object.freeze([
	"separator",
	"spacer",
	"spring"
]), Do = Object.freeze({
	adoptedMaxEntries: 64,
	containerMaxDepth: 3,
	directMaxEntries: 48,
	instanceMax: 1e6,
	serializedMaxLength: 16384,
	totalMaxNodes: 128,
	widgetIdMaxLength: 128
}), Oo = /^[A-Za-z0-9_.-]{1,128}$/u, ko = /^layout-([1-9][0-9]{0,5})$/u, Ao = new Set(Co), jo = new Set(wo), Mo = new Set(To), No = new Set(Eo), Po = new Set([
	"id",
	"kind",
	"source"
]), Fo = new Set([
	"instanceId",
	"style",
	"target",
	"type"
]), Io = new Set([
	"children",
	"direction",
	"instanceId",
	"padding",
	"type"
]), Lo = new Set([
	"children",
	"instanceId",
	"kind",
	"type"
]), Ro = new Set([
	"adopted",
	"allowMultiplePlacements",
	"nextInstance",
	"version",
	"zones"
]), zo = new Set($e);
function Q(e) {
	let t = Error(e);
	return t.name = "FenneviaComposableLayoutError", Object.defineProperties(t, {
		fenneviaCode: {
			enumerable: !1,
			value: e
		},
		fenneviaPhase: {
			enumerable: !1,
			value: "customize-layout"
		}
	}), t;
}
function Bo(e) {
	return typeof e == "object" && !!e;
}
function Vo(e, t) {
	return Object.keys(e).every((e) => t.has(e));
}
function Ho(e) {
	return typeof e == "string" && Ao.has(e);
}
function Uo(e) {
	return typeof e == "string" && jo.has(e);
}
function Wo(e) {
	return typeof e == "string" && No.has(e);
}
function Go(e) {
	return typeof e == "string" && Mo.has(e);
}
function Ko(e) {
	return typeof e == "string" && Oo.test(e);
}
function qo(e) {
	if (typeof e != "string") return !1;
	let t = ko.exec(e);
	if (!t) return !1;
	let n = Number(t[1]);
	return Number.isSafeInteger(n) && n > 0 && n <= Do.instanceMax;
}
function Jo(e) {
	let t = ko.exec(e);
	return t ? Number(t[1]) : 0;
}
function Yo(e) {
	if (!Bo(e) || !Vo(e, Po)) throw Q("FENNEVIA_COMPOSABLE_LAYOUT_TARGET_INVALID");
	if (e.source === "firefox" && Ko(e.id) && e.kind === void 0) return Object.freeze({
		id: e.id,
		source: "firefox"
	});
	if (e.source === "project" && typeof e.id == "string" && tt.has(e.id) && e.kind === void 0) return Object.freeze({
		id: e.id,
		source: "project"
	});
	if (e.source === "special" && Wo(e.kind) && e.id === void 0) return Object.freeze({
		kind: e.kind,
		source: "special"
	});
	throw Q("FENNEVIA_COMPOSABLE_LAYOUT_TARGET_INVALID");
}
function Xo(e) {
	return e.source === "special" ? null : `${e.source}:${e.id}`;
}
function Zo(e, t) {
	if (t !== void 0) {
		if (e.source !== "project" || !jt(e.id, t)) throw Q("FENNEVIA_COMPOSABLE_LAYOUT_STYLE_INVALID");
		return t === At(e.id) ? void 0 : t;
	}
}
function Qo(e) {
	if (e !== void 0 && e !== "none") {
		if (e === "standard") return e;
		throw Q("FENNEVIA_COMPOSABLE_LAYOUT_PADDING_INVALID");
	}
}
function $o(e) {
	return e.source === "project" && e.id === "customize-shell";
}
function es(e) {
	return e.source === "project" && dt.has(e.id);
}
function ts(e) {
	if (!Array.isArray(e) || e.length > Do.containerMaxDepth + 1 || e.some((e) => !Number.isSafeInteger(e) || e < 0)) throw Q("FENNEVIA_COMPOSABLE_LAYOUT_PATH_INVALID");
	return e;
}
function ns(e, t, n, r = Do.directMaxEntries) {
	if (!Array.isArray(e) || e.length > r) throw Q("FENNEVIA_COMPOSABLE_LAYOUT_NODES_INVALID");
	let i = [];
	for (let r of e) {
		if (!Bo(r)) throw Q("FENNEVIA_COMPOSABLE_LAYOUT_NODE_INVALID");
		if (n.totalNodes += 1, n.totalNodes > Do.totalMaxNodes) throw Q("FENNEVIA_COMPOSABLE_LAYOUT_TOO_LARGE");
		if (!qo(r.instanceId) || n.instanceIds.has(r.instanceId)) throw Q("FENNEVIA_COMPOSABLE_LAYOUT_INSTANCE_INVALID");
		if (n.instanceIds.add(r.instanceId), n.maxInstance = Math.max(n.maxInstance, Jo(r.instanceId)), r.type === "item" && Vo(r, Fo)) {
			let e = Yo(r.target), t = Zo(e, r.style), a = Xo(e);
			a && n.targetCounts.set(a, (n.targetCounts.get(a) ?? 0) + 1), $o(e) && (n.customizeCount += 1), i.push(Object.freeze({
				instanceId: r.instanceId,
				...t ? { style: t } : {},
				target: e,
				type: "item"
			}));
		} else if (r.type === "container" && Vo(r, Io) && Ho(r.direction)) {
			let e = Qo(r.padding), a = t + 1;
			if (a > Do.containerMaxDepth) throw Q("FENNEVIA_COMPOSABLE_LAYOUT_DEPTH_INVALID");
			i.push(Object.freeze({
				children: ns(r.children, a, n),
				direction: r.direction,
				instanceId: r.instanceId,
				...e ? { padding: e } : {},
				type: "container"
			}));
		} else if (r.type === "wrapper" && Vo(r, Lo) && Go(r.kind)) {
			let e = t + 1;
			if (e > Do.containerMaxDepth) throw Q("FENNEVIA_COMPOSABLE_LAYOUT_DEPTH_INVALID");
			i.push(Object.freeze({
				children: ns(r.children, e, n, 1),
				instanceId: r.instanceId,
				kind: r.kind,
				type: "wrapper"
			}));
		} else throw Q("FENNEVIA_COMPOSABLE_LAYOUT_NODE_INVALID");
	}
	return Object.freeze(i);
}
function rs(e, t) {
	for (let [n, r] of t) {
		if (r <= 1) continue;
		let [t, i] = n.split(":", 2);
		if (!e || t === "project" && dt.has(i)) throw Q("FENNEVIA_COMPOSABLE_LAYOUT_DUPLICATE_INVALID");
	}
}
function is(e) {
	if (!Bo(e) || !Vo(e, Ro) || e.version !== 2 || typeof e.allowMultiplePlacements != "boolean" || !Number.isSafeInteger(e.nextInstance) || e.nextInstance < 1 || e.nextInstance > Do.instanceMax || !Array.isArray(e.adopted) || e.adopted.length > Do.adoptedMaxEntries || e.adopted.some((e) => !Ko(e)) || new Set(e.adopted).size !== e.adopted.length || !Bo(e.zones) || !Vo(e.zones, zo) || $e.some((t) => !Array.isArray(e.zones?.[t]))) throw Q("FENNEVIA_COMPOSABLE_LAYOUT_INVALID");
	let t = {
		customizeCount: 0,
		instanceIds: new Set(),
		maxInstance: 0,
		targetCounts: new Map(),
		totalNodes: 0
	}, n = [];
	for (let r of $e) n.push([r, ns(e.zones[r], 0, t)]);
	if (t.customizeCount < 1) throw Q("FENNEVIA_COMPOSABLE_LAYOUT_CUSTOMIZE_REQUIRED");
	if (rs(e.allowMultiplePlacements, t.targetCounts), e.nextInstance <= t.maxInstance) throw Q("FENNEVIA_COMPOSABLE_LAYOUT_INSTANCE_INVALID");
	return Object.freeze({
		adopted: Object.freeze([...e.adopted]),
		allowMultiplePlacements: e.allowMultiplePlacements,
		nextInstance: e.nextInstance,
		version: 2,
		zones: Object.freeze(Object.fromEntries(n))
	});
}
function as(e, t) {
	let n = `layout-${t.value++}`;
	if (e.type === "item") {
		let t = Yo(e.target), r = Zo(t, e.style);
		return Object.freeze({
			instanceId: n,
			...r ? { style: r } : {},
			target: t,
			type: "item"
		});
	}
	if (e.type === "container" && Ho(e.direction) && Array.isArray(e.children)) {
		let r = Qo(e.padding);
		return Object.freeze({
			children: Object.freeze(e.children.map((e) => as(e, t))),
			direction: e.direction,
			instanceId: n,
			...r ? { padding: r } : {},
			type: "container"
		});
	}
	if (e.type === "wrapper" && Go(e.kind) && Array.isArray(e.children)) return Object.freeze({
		children: Object.freeze(e.children.map((e) => as(e, t))),
		instanceId: n,
		kind: e.kind,
		type: "wrapper"
	});
	throw Q("FENNEVIA_COMPOSABLE_LAYOUT_NODE_INVALID");
}
function os(e, t = {}) {
	let n = { value: 1 }, r = [];
	for (let t of $e) {
		let i = e[t] ?? [];
		r.push([t, Object.freeze(i.map((e) => as(e, n)))]);
	}
	return is({
		adopted: t.adopted ?? [],
		allowMultiplePlacements: t.allowMultiplePlacements ?? !1,
		nextInstance: n.value,
		version: 2,
		zones: Object.fromEntries(r)
	});
}
function ss(e) {
	if (typeof e != "string" || e === "" || e.length > Do.serializedMaxLength) return null;
	try {
		return is(JSON.parse(e));
	} catch {
		return null;
	}
}
function cs(e) {
	let t = JSON.stringify(is(e));
	if (t.length > Do.serializedMaxLength) throw Q("FENNEVIA_COMPOSABLE_LAYOUT_TOO_LARGE");
	return t;
}
function ls(e) {
	return e.type === "item" ? {
		instanceId: e.instanceId,
		...e.style ? { style: e.style } : {},
		target: e.target,
		type: "item"
	} : e.type === "container" ? {
		children: e.children.map(ls),
		direction: e.direction,
		instanceId: e.instanceId,
		...e.padding ? { padding: e.padding } : {},
		type: "container"
	} : {
		children: e.children.map(ls),
		instanceId: e.instanceId,
		kind: e.kind,
		type: "wrapper"
	};
}
function us(e) {
	return {
		adopted: [...e.adopted],
		allowMultiplePlacements: e.allowMultiplePlacements,
		nextInstance: e.nextInstance,
		version: 2,
		zones: Object.fromEntries($e.map((t) => [t, e.zones[t].map(ls)]))
	};
}
function ds(e) {
	if (typeof e != "string" || !$e.includes(e)) throw Q("FENNEVIA_COMPOSABLE_LAYOUT_ZONE_INVALID");
	return e;
}
function fs(e, t, n) {
	ts(n);
	let r = e.zones[ds(t)], i = Do.directMaxEntries;
	for (let e of n) {
		if (e >= r.length) throw Q("FENNEVIA_COMPOSABLE_LAYOUT_PATH_INVALID");
		let t = r[e];
		if (t.type === "item") throw Q("FENNEVIA_COMPOSABLE_LAYOUT_PARENT_INVALID");
		r = t.children, i = t.type === "wrapper" ? 1 : Do.directMaxEntries;
	}
	return Object.freeze({
		children: r,
		maxEntries: i
	});
}
function ps(e, t, n) {
	return fs(e, t, n).children;
}
function ms(e, t, n = !1) {
	if (!Number.isSafeInteger(e) || e < 0 || e > (n ? t : t - 1)) throw Q("FENNEVIA_COMPOSABLE_LAYOUT_INDEX_INVALID");
	return e;
}
function hs(e, t) {
	let n = ts(t.path);
	if (n.length === 0) throw Q("FENNEVIA_COMPOSABLE_LAYOUT_PATH_INVALID");
	let r = ps(e, ds(t.zone), n.slice(0, -1));
	return r[ms(n.at(-1), r.length)];
}
function gs(e) {
	return is(e);
}
function _s(e, t) {
	if (e.nextInstance > Do.instanceMax) throw Q("FENNEVIA_COMPOSABLE_LAYOUT_TOO_LARGE");
	return {
		instanceId: `layout-${e.nextInstance++}`,
		target: Yo(t),
		type: "item"
	};
}
function vs(e, t) {
	if (e.nextInstance > Do.instanceMax || !Ho(t)) throw Q("FENNEVIA_COMPOSABLE_LAYOUT_NODE_INVALID");
	return {
		children: [],
		direction: t,
		instanceId: `layout-${e.nextInstance++}`,
		type: "container"
	};
}
function ys(e, t) {
	if (e.nextInstance > Do.instanceMax || !Go(t)) throw Q("FENNEVIA_COMPOSABLE_LAYOUT_NODE_INVALID");
	return {
		children: [],
		instanceId: `layout-${e.nextInstance++}`,
		kind: t,
		type: "wrapper"
	};
}
function bs(e) {
	if (e.children.length >= e.maxEntries) throw Q("FENNEVIA_COMPOSABLE_LAYOUT_CONTAINER_FULL");
}
function xs(e, t, n) {
	let r = us(is(e)), i = fs(r, ds(n.zone), n.parentPath), { children: a } = i;
	return ms(n.index, a.length, !0), bs(i), a.splice(n.index, 0, _s(r, Yo(t))), gs(r);
}
function Ss(e, t, n) {
	let r = us(is(e)), i = fs(r, ds(n.zone), n.parentPath), { children: a } = i;
	return ms(n.index, a.length, !0), bs(i), a.splice(n.index, 0, vs(r, t)), gs(r);
}
function Cs(e, t, n) {
	let r = us(is(e)), i = fs(r, ds(n.zone), n.parentPath), { children: a } = i;
	return ms(n.index, a.length, !0), bs(i), a.splice(n.index, 0, ys(r, t)), gs(r);
}
function ws(e, t) {
	let n = us(is(e)), r = ts(t.path);
	if (r.length === 0) throw Q("FENNEVIA_COMPOSABLE_LAYOUT_PATH_INVALID");
	let i = ps(n, ds(t.zone), r.slice(0, -1));
	return i.splice(ms(r.at(-1), i.length), 1), gs(n);
}
function Ts(e, t) {
	return e.length <= t.length && e.every((e, n) => e === t[n]);
}
function Es(e, t) {
	let n = t.slice(0, -1);
	if (Ts(n, e) && e.length > n.length) {
		let r = n.length;
		if (e[r] > t.at(-1)) {
			let t = [...e];
			return --t[r], t;
		}
	}
	return e;
}
function Ds(e, t, n) {
	let r = is(e), i = ts(t.path), a = ts(n.parentPath);
	if (i.length === 0) throw Q("FENNEVIA_COMPOSABLE_LAYOUT_PATH_INVALID");
	if (t.zone === n.zone && Ts(i, a)) throw Q("FENNEVIA_COMPOSABLE_LAYOUT_CYCLE_INVALID");
	let o = us(r);
	hs(o, t), ps(o, ds(n.zone), a);
	let s = i.slice(0, -1), c = ps(o, ds(t.zone), s), l = ms(i.at(-1), c.length), [u] = c.splice(l, 1), d = t.zone === n.zone ? Es(a, i) : a, f = fs(o, ds(n.zone), d), { children: p } = f, m = n.index;
	return t.zone === n.zone && s.length === a.length && s.every((e, t) => e === a[t]) && l < m && --m, ms(m, p.length, !0), bs(f), p.splice(m, 0, u), gs(o);
}
function Os(e, t) {
	if (typeof t != "boolean") throw Q("FENNEVIA_COMPOSABLE_LAYOUT_MULTIPLE_INVALID");
	return is({
		...e,
		allowMultiplePlacements: t
	});
}
function ks(e, t, n) {
	if (!Ho(n)) throw Q("FENNEVIA_COMPOSABLE_LAYOUT_NODE_INVALID");
	let r = us(is(e)), i = hs(r, t);
	if (i.type !== "container") throw Q("FENNEVIA_COMPOSABLE_LAYOUT_PARENT_INVALID");
	return i.direction = n, gs(r);
}
function As(e, t, n) {
	if (!Uo(n)) throw Q("FENNEVIA_COMPOSABLE_LAYOUT_PADDING_INVALID");
	let r = us(is(e)), i = hs(r, t);
	if (i.type !== "container") throw Q("FENNEVIA_COMPOSABLE_LAYOUT_PARENT_INVALID");
	return n === "none" ? delete i.padding : i.padding = n, gs(r);
}
function js(e, t, n) {
	let r = us(is(e)), i = hs(r, t);
	if (i.type !== "item" || i.target.source !== "project" || !jt(i.target.id, n)) throw Q("FENNEVIA_COMPOSABLE_LAYOUT_STYLE_INVALID");
	return n === At(i.target.id) ? delete i.style : i.style = n, gs(r);
}
function Ms(e, t) {
	for (let n of e) t(n), n.type !== "item" && Ms(n.children, t);
}
function Ns(e, t) {
	let n = Yo(t), r = Xo(n), i = (e, t, a) => {
		for (let [o, s] of e.entries()) {
			let e = [...a, o];
			if (s.type === "item" && (r === null ? s.target.source === "special" && n.source === "special" && s.target.kind === n.kind : Xo(s.target) === r)) return Object.freeze({
				path: Object.freeze(e),
				zone: t
			});
			if (s.type !== "item") {
				let n = i(s.children, t, e);
				if (n) return n;
			}
		}
		return null;
	};
	for (let t of $e) {
		let n = i(e.zones[t], t, []);
		if (n) return n;
	}
	return null;
}
function Ps(e) {
	return es(Yo(e));
}
function Fs(e, t) {
	let n = is(e);
	for (let e of $e) {
		if (!t[e]) continue;
		let r = !1;
		if (Ms(n.zones[e], (e) => {
			e.type === "item" && e.target.source === "project" && e.target.id === "customize-shell" && (r = !0);
		}), r) return !0;
	}
	return !1;
}
// src/firefox/customize-layout/migration.ts
var $ = (e, t) => Object.freeze({
	...t ? { style: t } : {},
	target: Object.freeze({
		id: e,
		source: "project"
	}),
	type: "item"
}), Is = (e, t) => Object.freeze({
	children: Object.freeze(t ? [t] : []),
	kind: e,
	type: "wrapper"
}), Ls = (e, t, ...n) => Object.freeze({
	children: Object.freeze(n),
	direction: e,
	padding: t,
	type: "container"
}), Rs = (e) => Object.freeze({
	target: Object.freeze({
		kind: e,
		source: "special"
	}),
	type: "item"
}), zs = (e) => e.type === "widget" ? Object.freeze({
	id: e.id,
	source: "firefox"
}) : e.type === "fennevia" ? Object.freeze({
	id: e.id,
	source: "project"
}) : Object.freeze({
	kind: e.kind,
	source: "special"
});
function Bs(e, t, n, r = []) {
	let i = n.map((e) => ({
		target: zs(e),
		type: "item"
	}));
	return t.length + i.length + r.length > Do.directMaxEntries ? [
		...t,
		Ls(e, "none", ...i),
		...r
	] : [
		...t,
		...i,
		...r
	];
}
function Vs(e = "tabs-left") {
	let t = e === "tabs-left" ? "left" : "right", n = t === "left" ? "right" : "left", r = {
		left: Object.freeze([]),
		right: Object.freeze([])
	};
	return r[t] = Object.freeze([
		Ls("row", "standard", Is("expanded", $("address-launcher", "with-site-status"))),
		Is("expanded", $("tabs", "with-new-tab")),
		Rs("separator")
	]), r[n] = Object.freeze([Is("expanded", $("bookmarks"))]), os({
		bottom: [Is("expanded", Is("center", $("downloads-status")))],
		left: r.left,
		right: r.right,
		top: [
			$("back"),
			$("forward"),
			$("reload-stop"),
			$("home"),
			$("trust"),
			Is("expanded"),
			$("show-downloads"),
			$("extensions"),
			$("settings"),
			$("customize-shell"),
			$("application-menu"),
			$("private-indicator"),
			$("minimize-window"),
			$("toggle-maximize-window"),
			$("close-window")
		]
	});
}
function Hs(e, t) {
	let n = t === "tabs-left" ? "left" : "right", r = n === "left" ? "right" : "left", i = Bs("column", [
		$("trust"),
		$("address-launcher"),
		Is("expanded", $("tabs"))
	], e.zones[n]), a = Bs("column", [Is("expanded", $("bookmarks"))], e.zones[r]);
	return os({
		bottom: Bs("row", [$("downloads-status")], e.zones.bottom),
		left: n === "left" ? i : a,
		right: n === "right" ? i : a,
		top: Bs("row", [
			$("back"),
			$("forward"),
			$("reload-stop"),
			$("home")
		], e.zones.top, [
			$("extensions"),
			$("settings"),
			$("customize-shell"),
			$("application-menu"),
			$("private-indicator"),
			$("minimize-window"),
			$("toggle-maximize-window"),
			$("close-window")
		])
	}, { adopted: e.adopted });
}
// src/firefox/toolbar-widgets/palette.ts
var Us = new Map([
	["address-launcher", {
		icon: "search",
		label: "Address launcher",
		tooltip: "Open address and search"
	}],
	["application-menu", {
		icon: "menu",
		label: "Firefox menu",
		tooltip: "Open the Firefox application menu"
	}],
	["back", {
		icon: "back",
		label: "Back",
		tooltip: "Go back"
	}],
	["bookmarks", {
		icon: "bookmark",
		label: "Bookmarks",
		tooltip: "Browse bookmarks"
	}],
	["close-window", {
		icon: "close",
		label: "Close window",
		tooltip: "Close this window"
	}],
	["customize-shell", {
		icon: "customize",
		label: "Customize Fennevia",
		tooltip: "Customize panels and widgets"
	}],
	["downloads-status", {
		icon: "download",
		label: "Download status",
		tooltip: "Show download progress and status"
	}],
	["extensions", {
		icon: "extension",
		label: "Extensions",
		tooltip: "Open Unified Extensions"
	}],
	["forward", {
		icon: "forward",
		label: "Forward",
		tooltip: "Go forward"
	}],
	["home", {
		icon: "home",
		label: "Home",
		tooltip: "Open the home page"
	}],
	["minimize-window", {
		icon: "minimize",
		label: "Minimize window",
		tooltip: "Minimize this window"
	}],
	["new-tab", {
		icon: "plus",
		label: "New tab",
		tooltip: "Open a new tab"
	}],
	["private-indicator", {
		icon: "private",
		label: "Private browsing",
		tooltip: "Private browsing window"
	}],
	["reload-stop", {
		icon: "reload",
		label: "Reload or stop",
		tooltip: "Reload or stop loading"
	}],
	["settings", {
		icon: "settings",
		label: "Settings",
		tooltip: "Open Firefox settings"
	}],
	["show-bookmarks", {
		icon: "bookmark",
		label: "Show bookmarks panel",
		tooltip: "Reveal the Fennevia bookmarks panel"
	}],
	["show-downloads", {
		icon: "download",
		label: "Open Firefox downloads",
		tooltip: "Open the Firefox downloads panel"
	}],
	["show-translate", {
		icon: "translate",
		label: "Translate this page",
		tooltip: "Open Firefox built-in translations"
	}],
	["tabs", {
		icon: "tab",
		label: "Tabs",
		tooltip: "Browse open tabs"
	}],
	["toggle-maximize-window", {
		icon: "maximize",
		label: "Maximize or restore window",
		tooltip: "Maximize or restore this window"
	}],
	["trust", {
		icon: "shield",
		label: "Site trust",
		tooltip: "Open site information and protections"
	}]
]), Ws = [
	[{
		source: "special",
		kind: "separator"
	}, "Separator"],
	[{
		source: "special",
		kind: "spacer"
	}, "Space"],
	[{
		source: "special",
		kind: "spring"
	}, "Flexible space"],
	[{
		source: "container",
		direction: "row"
	}, "Row"],
	[{
		source: "container",
		direction: "column"
	}, "Column"],
	[{
		source: "wrapper",
		kind: "center"
	}, "Center"],
	[{
		source: "wrapper",
		kind: "expanded"
	}, "Expanded"],
	[{
		source: "wrapper",
		kind: "padding"
	}, "Padding"]
];
function Gs(e, t) {
	let n = new Set(), r;
	try {
		r = t.areas;
	} catch {
		r = void 0;
	}
	let i = Array.isArray(r) ? r : [ta];
	for (let e of i) {
		if (typeof e != "string") continue;
		let r;
		try {
			r = Reflect.apply(t.getWidgetIdsInArea, t, [e]);
		} catch {
			continue;
		}
		if (Array.isArray(r)) for (let e of r) typeof e == "string" && n.add(e);
	}
	if (!X(t.getUnusedWidgets)) return n;
	let a = e.gNavToolbox, o = Y(a) ? a.palette : void 0;
	if (!Y(o)) return n;
	try {
		let e = Reflect.apply(t.getUnusedWidgets, t, [o]);
		if (!Array.isArray(e)) return n;
		for (let t of e) Y(t) && typeof t.id == "string" && n.add(t.id);
		return n;
	} catch {
		return n;
	}
}
var Ks = [...st, ...et.filter((e) => !ct.has(e))];
function qs() {
	let e = 0, t = new Map(), n = new Map();
	function r(r) {
		let i = "id" in r ? r.id : r.source === "container" ? r.direction : r.kind, a = r.source + ":" + i, o = t.get(a) ?? "palette-" + ++e;
		return t.set(a, o), n.set(o, Object.freeze(r)), o;
	}
	function i(e, i, a, o, s) {
		n.clear();
		let c = [], l = Ks.filter((t) => !i.has(t) || e && !Ps({
			source: "project",
			id: t
		})), u = new Set(l.filter((e) => it.has(e)).map((e) => lt[e]));
		for (let e of l) {
			let t = Us.get(e), n = r({
				id: e,
				source: "project"
			}), i = lt[e] ?? "", a = it.has(e), o = ot.has(e) && i !== "" && u.has(i);
			c.push(Object.freeze({
				featureGroup: a || o ? i : "",
				icon: t?.icon ?? "generic",
				iconUrl: "",
				kind: a ? "feature" : o ? "feature-companion" : "project",
				label: t?.label ?? "Fennevia widget",
				token: n
			}));
		}
		for (let t of o) {
			if (c.length >= 256 - Ws.length) break;
			if (!e && a.has(t) || xa.has(t) || Ha(t) !== null || !hn(t)) continue;
			let n = s(t);
			n && c.push(Object.freeze({
				...n,
				token: r({
					id: t,
					source: "firefox"
				})
			}));
		}
		for (let [e, t] of Ws) {
			let n = e.source === "container" ? e.direction : e.kind, i = r(e);
			c.push(Object.freeze({
				featureGroup: "",
				icon: e.source === "special" ? "" : n,
				iconUrl: "",
				kind: e.source,
				label: t,
				token: i
			}));
		}
		for (let [e, r] of t) n.has(r) || t.delete(e);
		return Object.freeze(c);
	}
	return {
		build: i,
		targets: n,
		clear() {
			n.clear(), t.clear();
		}
	};
}
// src/firefox/toolbar-widgets/snapshots.ts
var Js = Object.freeze({
	attributeFilter: Object.freeze([
		"badge",
		"badgeStyle",
		"disabled",
		"label",
		"style",
		"tooltiptext"
	]),
	attributes: !0,
	subtree: !0
}), Ys = (e) => Object.freeze({
	badgeBackground: "",
	badgeText: "",
	badgeTextColor: "",
	disabled: !1,
	handle: "",
	icon: "",
	iconUrl: "",
	kind: e,
	label: "",
	missing: !1,
	parts: Object.freeze([]),
	tooltip: ""
}), Xs = (e) => {
	let t = Us.get(e);
	return Object.freeze({
		badgeBackground: "",
		badgeText: "",
		badgeTextColor: "",
		disabled: !1,
		handle: "",
		icon: t?.icon ?? "generic",
		iconUrl: "",
		kind: "project",
		label: t?.label ?? "Fennevia widget",
		missing: !1,
		parts: Object.freeze([]),
		tooltip: t?.tooltip ?? t?.label ?? ""
	});
};
function Zs({ boundary: e, requireWindow: t, registry: n, readSettings: r, listeners: i }) {
	let { firefoxVersion: a, windowKind: o } = e.snapshot(), s = new Set(), c = So(t, (e) => {
		let t = n.register(e);
		return s.add(t), t;
	}, a, o === "private"), l = qs(), u = !1, d = 0, f = 0, p = null, m = null, h, g = nn(), v = () => {
		let e = m;
		m = null, e && X(e.disconnect) && Reflect.apply(e.disconnect, e, []);
	}, y = (e) => {
		if (v(), !e.size) return;
		let n = t().MutationObserver;
		if (X(n)) try {
			let t = Reflect.construct(n, [() => {
				T();
			}]);
			if (!X(t.observe) || !X(t.disconnect)) return;
			m = t;
			for (let n of e) Reflect.apply(t.observe, t, [n, Js]);
		} catch {
			v();
		}
	}, b = (e) => {
		for (let t of s) e.has(t) || n.release(t);
		s = e;
	}, x = () => {
		let e = t(), n = Na(e);
		if (!n) return null;
		let { layout: i, layoutState: a, panels: o, style: s } = r(), u = Gs(e, n), d = new Set(), p = new Set(), m = new Set(), h = new Set(), g = 0, _ = (e) => {
			if (e.type !== "item") {
				let t = Object.freeze(e.children.map(_)), { instanceId: n } = e;
				return e.type === "container" ? Object.freeze({
					children: t,
					direction: e.direction,
					instanceId: n,
					padding: e.padding ?? "none",
					type: e.type
				}) : Object.freeze({
					children: t,
					instanceId: n,
					kind: e.kind,
					type: e.type
				});
			}
			g++;
			let t, r = "", { target: i } = e;
			if (i.source === "project") r = i.id, m.add(r), t = Xs(r);
			else if (i.source === "special") t = Ys(i.kind);
			else {
				h.add(i.id);
				let e = c.readWidgetEntryForId(u, n, i.id);
				e.node && d.add(e.node), t = e.widget, t.handle && p.add(t.handle);
				for (let e of t.parts) p.add(e.handle);
			}
			return Object.freeze({
				instanceId: e.instanceId,
				projectId: r,
				style: r === "" ? "" : e.style ?? At(r),
				type: e.type,
				widget: t
			});
		}, v = Object.fromEntries($e.map((e) => [e, Object.freeze(i.zones[e].map(_))])), x = Object.freeze({
			allowMultiplePlacements: i.allowMultiplePlacements,
			available: !0,
			canEdit: Pa(e) !== null,
			layout: Object.freeze(v),
			layoutState: a,
			palette: l.build(i.allowMultiplePlacements, m, h, u, (e) => c.paletteEntryForWidgetId(n, e)),
			panels: Wt(o ?? Ut()),
			panelsCustomized: o !== null,
			style: Xt(s)
		});
		return b(p), f = g, y(d), x;
	}, S = (e) => {
		let t = JSON.stringify(e);
		if (t === h) return;
		let n = h === void 0;
		if (h = t, g = e, n) return;
		d++;
		let r = Object.freeze({
			revision: d,
			snapshot: e,
			type: "snapshot"
		});
		for (let e of Array.from(i)) e(r);
	}, C = () => {
		l.clear(), f = 0, b(new Set());
		try {
			v();
		} finally {
			S(nn());
		}
	}, w = () => {
		if (u) return;
		let t;
		try {
			if (p?.(), t = x(), !t) return C();
		} catch (t) {
			let n = t;
			try {
				C();
			} catch (e) {
				n = AggregateError([t, e], "Toolbar refresh failed", { cause: t });
			}
			throw _(n) ? n : Z(e, "FENNEVIA_FIREFOX_TOOLBAR_WIDGETS_SNAPSHOT_FAILED", "firefox-toolbar-widgets-snapshot", "window.CustomizableUI", n);
		}
		S(t);
	}, T = () => {
		if (u || p) return;
		let e = t(), { setTimeout: n, clearTimeout: r } = e;
		if (X(n) && X(r)) {
			let t = Reflect.apply(n, e, [() => {
				p = null, w();
			}, 0]);
			p = () => {
				p = null, Reflect.apply(r, e, [t]);
			};
			return;
		}
		let i = !0;
		p = () => {
			i = !1, p = null;
		}, queueMicrotask(() => {
			i && w();
		});
	};
	return {
		publish: w,
		scheduleRefresh: T,
		flushPending() {
			p && w();
		},
		get snapshot() {
			return g;
		},
		get revision() {
			return d;
		},
		get widgetCount() {
			return f;
		},
		get paletteTargets() {
			return l.targets;
		},
		dispose() {
			u = !0, g = nn(), h = void 0, s.clear(), c.dispose(), l.clear();
			try {
				p?.();
			} finally {
				v();
			}
		}
	};
}
// src/firefox/toolbar-widgets/layout-edit.ts
function Qs(e, t, n) {
	switch (t.type) {
		case "add-node": {
			let r = n.get(t.token);
			if (!r) throw Error("FENNEVIA_COMPOSABLE_LAYOUT_PALETTE_INVALID");
			if (r.source === "container") return Ss(e, r.direction, t);
			if (r.source === "wrapper") return Cs(e, r.kind, t);
			if (r.source !== "special" && (!e.allowMultiplePlacements || Ps(r))) {
				let n = Ns(e, r);
				if (n) return Ds(e, n, t);
			}
			return xs(e, r, t);
		}
		case "move-node": return Ds(e, t.from, t.to);
		case "remove-node": return ws(e, t.location);
		case "set-multiple-placements": return Os(e, t.allow);
		case "set-container-direction": return ks(e, t.location, t.direction);
		case "set-container-padding": return As(e, t.location, t.padding);
		case "set-node-style": return js(e, t.location, t.style);
		case "clean-layout": return os({ top: [{
			target: {
				id: "customize-shell",
				source: "project"
			},
			type: "item"
		}] }, { allowMultiplePlacements: e.allowMultiplePlacements });
		case "reset-layout": return null;
	}
}
// src/firefox/settings/native.ts
var $s = class extends Error {
	constructor() {
		super("FENNEVIA_SETTINGS_NATIVE_UNAVAILABLE");
	}
};
function ec(e, t, n) {
	let r = e[t];
	if (!X(r)) throw new $s();
	return Reflect.apply(r, e, n);
}
function tc(e) {
	let t = Pa(e), n = Na(e);
	if (!t || !n || !X(t.prefHasUserValue) || !X(n.getPlacementOfWidget) || !X(n.addWidgetToArea) || !X(n.removeWidgetFromArea)) throw new $s();
	return Object.freeze({
		read(e) {
			if (!ec(t, "prefHasUserValue", [e])) return null;
			let n = ec(t, "getStringPref", [e]);
			if (typeof n != "string") throw new $s();
			return n;
		},
		write(e, n) {
			n === null ? ec(t, "clearUserPref", [e]) : ec(t, "setStringPref", [e, n]);
		},
		exists(t) {
			if (xa.has(t) || Ha(t) !== null) return !1;
			let r = n.areas;
			if (!Array.isArray(r)) throw new $s();
			for (let e of r) {
				if (typeof e != "string") throw new $s();
				let r = ec(n, "getWidgetIdsInArea", [e]);
				if (!Array.isArray(r)) throw new $s();
				if (r.includes(t)) return !0;
			}
			let i = e.gNavToolbox;
			if (!Y(i) || !Y(i.palette)) throw new $s();
			let a = ec(n, "getUnusedWidgets", [i.palette]);
			if (!Array.isArray(a)) throw new $s();
			return a.some((e) => Y(e) && e.id === t);
		},
		placement(e) {
			let t = ec(n, "getPlacementOfWidget", [e]);
			if (t == null) return null;
			if (!Y(t) || typeof t.area != "string" || t.area === "" || !Number.isInteger(t.position) || t.position < 0) throw new $s();
			return Object.freeze({
				area: t.area,
				position: t.position
			});
		},
		place(e, t) {
			t === null ? ec(n, "removeWidgetFromArea", [e]) : ec(n, "addWidgetToArea", [
				e,
				t.area,
				...t.position === void 0 ? [] : [t.position]
			]);
		},
		isExtension(e) {
			return La(n, e);
		},
		addonsArea: Ia(n)
	});
}
// src/firefox/settings/model.ts
var nc = 65536, rc = class extends Error {
	status;
	constructor(e) {
		super("FENNEVIA_SETTINGS_FILE_" + e.toUpperCase().replaceAll("-", "_")), this.name = "FenneviaSettingsFileError", this.status = e;
	}
};
function ic(e) {
	if (cc(e.layout).some((e) => xa.has(e) || Ha(e) !== null)) throw new rc("invalid");
	let t = e.panels;
	if (!Fs(e.layout, {
		top: !0,
		left: t.leftPanelEnabled,
		right: t.rightPanelEnabled,
		bottom: t.bottomPanelEnabled
	})) throw new rc("invalid");
	return Object.freeze(e);
}
function ac(e) {
	if (typeof e != "string") throw new rc("invalid");
	if (e.length > 65536 || new TextEncoder().encode(e).byteLength > 65536) throw new rc("too-large");
	let t;
	try {
		t = JSON.parse(e.replace(/^\uFEFF/u, ""));
	} catch {
		throw new rc("invalid");
	}
	if (!t || typeof t != "object" || Array.isArray(t) || t.format !== "fennevia-settings") throw new rc("invalid");
	if (t.version !== 1) throw new rc("unsupported");
	if (!Object.keys(t).every((e) => [
		"format",
		"version",
		"layout",
		"style",
		"panels"
	].includes(e))) throw new rc("invalid");
	let n = ss(JSON.stringify(t.layout)), r = bn(JSON.stringify(t.style)), i = Tn(JSON.stringify(t.panels));
	if (!n || !r || !i) throw new rc("invalid");
	return ic({
		layout: Object.freeze({
			...n,
			adopted: Object.freeze([])
		}),
		style: r,
		panels: i
	});
}
function oc(e) {
	ic(e);
	let t = JSON.stringify({
		format: "fennevia-settings",
		version: 1,
		layout: JSON.parse(cs({
			...e.layout,
			adopted: []
		})),
		style: JSON.parse(xn(e.style)),
		panels: JSON.parse(En(e.panels))
	}, null, 2) + "\n";
	return ac(t), t;
}
function sc(e) {
	let t = (e) => e.flatMap((e) => e.type === "item" ? [e] : t(e.children));
	return Object.freeze(Object.values(e.zones).flatMap(t));
}
function cc(e) {
	return Object.freeze([...new Set(sc(e).flatMap((e) => e.target.source === "firefox" ? [e.target.id] : []))]);
}
// src/firefox/settings/transaction.ts
var lc = [
	"fennevia.customize.layout",
	"fennevia.customize.style",
	"fennevia.customize.panels"
], uc = class extends Error {
	constructor(e) {
		super("FENNEVIA_SETTINGS_ROLLBACK_FAILED", { cause: e }), Object.defineProperty(this, "fenneviaPhase", { value: "settings-import-rollback" });
	}
};
function dc(e) {
	return Object.freeze(Object.fromEntries(lc.map((t) => [t, e.read(t)])));
}
function fc(e, t) {
	return lc.every((n) => e.read(n) === t[n]);
}
function pc(e, t, n, r) {
	let i = t ? cc(t) : [], a = r === "edit" ? new Set(cc(n)) : new Set(), o = new Set(n.adopted.filter((e) => i.includes(e))), s = [], c = (e) => r === "edit" ? { area: e } : {
		area: e,
		position: 0
	};
	for (let t of n.adopted) if (!i.includes(t) && e.exists(t)) {
		let n = e.placement(t);
		if (n?.area !== "nav-bar") continue;
		s.push({
			id: t,
			before: n,
			after: e.isExtension(t) ? c(e.addonsArea) : null
		});
	}
	for (let t of i) {
		if (a.has(t) || o.has(t) || !e.exists(t)) continue;
		let n = e.placement(t);
		(n === null || n.area === e.addonsArea) && (s.push({
			id: t,
			before: n,
			after: c(ta)
		}), o.add(t));
	}
	return {
		changes: s,
		serialized: t ? cs({
			...t,
			adopted: [...o]
		}) : null
	};
}
function mc(e, t, n) {
	let { changes: r, serialized: i } = pc(e, t, n, "edit");
	gc(e, r, [{
		name: ra,
		before: e.read(ra),
		after: i
	}]);
}
function hc(e, t, n, r) {
	if (!fc(e, r)) return "changed";
	let { changes: i, serialized: a } = pc(e, t.layout, n, "import"), o = {
		"fennevia.customize.layout": a,
		"fennevia.customize.style": xn(t.style),
		"fennevia.customize.panels": En(t.panels)
	};
	try {
		return gc(e, i, lc.map((e) => ({
			name: e,
			before: r[e],
			after: o[e]
		}))), "imported";
	} catch (e) {
		if (e instanceof uc) throw e;
		return "failed";
	}
}
function gc(e, t, n) {
	let r = [], i = [];
	try {
		for (let n of t) if (r.push(n), e.place(n.id, n.after), e.placement(n.id)?.area !== n.after?.area) throw Error("FENNEVIA_SETTINGS_PLACEMENT_FAILED");
		for (let t of n) if (i.push(t), e.write(t.name, t.after), e.read(t.name) !== t.after) throw Error("FENNEVIA_SETTINGS_WRITE_FAILED");
	} catch (t) {
		let n = !1;
		for (let t of i.reverse()) try {
			e.write(t.name, t.before), e.read(t.name) !== t.before && (n = !0);
		} catch {
			n = !0;
		}
		for (let t of r) try {
			e.place(t.id, null);
		} catch {
			n = !0;
		}
		for (let t of r.filter((e) => e.before !== null).sort((e, t) => e.before.area.localeCompare(t.before.area) || e.before.position - t.before.position)) try {
			e.place(t.id, t.before);
		} catch {
			n = !0;
		}
		for (let { id: t, before: i } of r) try {
			let r = e.placement(t);
			(r?.area !== i?.area || r?.position !== i?.position) && (n = !0);
		} catch {
			n = !0;
		}
		throw n ? new uc(t) : t;
	}
}
// src/firefox/settings/transfer.ts
function _c(e) {
	let t = !1, n = !1, r = 0, i = null, a = null, o = (e) => {
		if (!Y(e.crypto)) throw new $s();
		let t = ec(e.crypto, "randomUUID", []);
		if (typeof t != "string" || !/^[0-9a-f-]{36}$/u.test(t)) throw new $s();
		return t;
	}, s = (e, t, n) => {
		if (!Y(e.Cc) || !Y(e.Ci)) throw new $s();
		let r = e.Cc["@mozilla.org/filepicker;1"], i = e.Ci.nsIFilePicker;
		if (!Y(r) || !Y(i)) throw new $s();
		let o = ec(r, "createInstance", [i]);
		if (!Y(o)) throw new $s();
		return ec(o, "init", [
			e.browsingContext,
			t,
			n ? i.modeSave : i.modeOpen
		]), ec(o, "appendFilter", ["JSON", "*.json"]), o.defaultExtension = "json", n && (o.defaultString = "fennevia-settings.json"), new Promise((e, t) => {
			let r = !1, s = (t) => {
				r || (r = !0, a = null, e(t));
			};
			a = () => s(null);
			let c = (e) => {
				r || (r = !0, a = null, t(e));
			};
			try {
				ec(o, "open", [(e) => {
					if (!r) try {
						if (e !== i.returnOK && !(n && e === i.returnReplace)) {
							s(null);
							return;
						}
						let t = o.file;
						if (!Y(t) || typeof t.path != "string" || t.path === "") throw new $s();
						s({
							path: t.path,
							replace: e === i.returnReplace
						});
					} catch (e) {
						c(e);
					}
				}]);
			} catch (e) {
				c(e);
			}
		});
	}, c = () => (r += 1, i = null, a?.(), { status: "cancelled" });
	return Object.freeze({
		transfer: async (a) => {
			let l = cn(a);
			if (l.type === "cancel") return c();
			if (t) return { status: "cancelled" };
			if (n) return { status: "busy" };
			n = !0;
			let u = ++r, d = () => !t && r === u, f = !1;
			try {
				let t = e.getWindow(), n = tc(t);
				if (l.type === "apply-import") {
					let t = i;
					if (i = null, !t || t.token !== l.token) return { status: "changed" };
					let r = hc(n, t.settings, e.getSettings().layout, t.expected);
					return f = !0, e.onChanged(), { status: r };
				}
				i = null;
				let r = t.IOUtils;
				if (!Y(r)) throw new $s();
				let a = e.getSettings(), c = dc(n), u = l.type === "export" ? oc(a) : null, p = await s(t, l.title, l.type === "export");
				if (!p || !d()) return { status: "cancelled" };
				if (u !== null) {
					let e = p.path + ".fennevia-" + o(t) + ".tmp";
					await ec(r, "writeUTF8", [
						e,
						"",
						{ mode: "create" }
					]);
					try {
						return !d() || (await ec(r, "writeUTF8", [
							e,
							u,
							{
								mode: "overwrite",
								flush: !0
							}
						]), !d()) ? { status: "cancelled" } : (await ec(r, "move", [
							e,
							p.path,
							{ noOverwrite: !p.replace }
						]), { status: "exported" });
					} finally {
						await ec(r, "remove", [e, { ignoreAbsent: !0 }]);
					}
				}
				let m = await ec(r, "read", [p.path, { maxBytes: nc + 1 }]);
				if (!d()) return { status: "cancelled" };
				if (!ArrayBuffer.isView(m)) throw new rc("invalid");
				if (m.byteLength > 65536) throw new rc("too-large");
				let h;
				try {
					h = new TextDecoder("utf-8", { fatal: !0 }).decode(m);
				} catch {
					throw new rc("invalid");
				}
				let g = ac(h);
				if (!fc(n, c)) return { status: "changed" };
				let _ = "settings-import-" + o(t);
				return i = {
					token: _,
					settings: g,
					expected: c
				}, {
					status: "ready",
					token: _,
					widgetCount: sc(g.layout).length,
					missingCount: cc(g.layout).filter((e) => !n.exists(e)).length
				};
			} catch (e) {
				if (f || e instanceof uc) throw e;
				return d() ? e instanceof rc ? { status: e.status } : e instanceof $s ? { status: "unavailable" } : { status: "failed" } : { status: "cancelled" };
			} finally {
				n = !1;
			}
		},
		dispose() {
			t = !0, c();
		}
	});
}
// src/firefox/toolbar-widgets/controller.ts
function vc(e) {
	return !(e instanceof Error) || e.name !== "FenneviaComposableLayoutError" ? !1 : Reflect.get(e, "fenneviaPhase") === "customize-layout" && typeof Reflect.get(e, "fenneviaCode") == "string";
}
function yc({ boundary: e, frame: t, onFatalError: n, window: r }) {
	if (e.assertOwnsWindow(r), !Y(r) || !Y(t) || typeof t.contains != "function") throw Z(e, "FENNEVIA_FIREFOX_TOOLBAR_WIDGETS_OPTIONS_INVALID", "firefox-toolbar-widgets-create", "window");
	let i = (e) => Reflect.apply(t.contains, t, [e]) === !0, a = r, o = !1, s = 0, c = null, l = null, u = null, d = Kt(), f = [], p = new Set(), m = new Set(), h = e.createHandleRegistry("toolbar-widget"), g = () => {
		if (o || !a) throw Z(e, "FENNEVIA_FIREFOX_TOOLBAR_WIDGETS_DISPOSED", "firefox-toolbar-widgets-access", "window");
		return a;
	}, v = () => {
		let t = Ba(g()), n = t.find((e) => e.snapshot.requirement === "required" && !e.snapshot.available);
		if (n) throw Z(e, "FENNEVIA_FIREFOX_TOOLBAR_WIDGETS_CAPABILITY_MISSING", "firefox-toolbar-widgets-capability", n.snapshot.symbol, n.cause);
		return Object.freeze(t.map((e) => e.snapshot));
	}, y = xo({
		boundary: e,
		getWindowOrNull: () => a,
		isDisposed: () => o,
		onActionDelta(e) {
			s += e;
		},
		popupListeners: m,
		registry: h,
		requireProjectHost: (t) => {
			let n = g();
			if (!Y(t) || !X(t.getBoundingClientRect) || t.ownerDocument !== n.document || i(t) !== !0) throw Z(e, "FENNEVIA_FIREFOX_TOOLBAR_WIDGETS_HOST_INVALID", "firefox-toolbar-widgets-action", "toolbar-widgets.host");
			return t;
		},
		requireWindow: g
	}), { onPopupHidden: b, onPopupShown: x } = y, S = () => l ?? Vs(u?.sidePanelLayout), C = Zs({
		boundary: e,
		registry: h,
		requireWindow: g,
		listeners: p,
		readSettings: () => ({
			layout: S(),
			layoutState: c ? "reset-required" : l ? "customized" : "default",
			panels: u,
			style: d
		})
	}), { scheduleRefresh: w } = C, T = Object.freeze({
		onAreaReset: w,
		onCustomizeEnd: w,
		onWidgetAdded: w,
		onWidgetCreated: w,
		onWidgetDestroyed: w,
		onWidgetInstanceRemoved: w,
		onWidgetMoved: w,
		onWidgetOverflow: w,
		onWidgetRemoved: w,
		onWidgetReset: w,
		onWidgetUndoMove: w,
		onWidgetUnderflow: w
	}), E = () => {
		let e = Pa(g()), t = (t) => e ? Fa(e, t) : "", n = t(ra);
		if (u = Tn(t(aa)), d = bn(t("fennevia.customize.style")) ?? Kt(), l = ss(n), c = null, l || !n) return;
		let r = yn(n);
		if (r) try {
			let e = Hs(r, u?.sidePanelLayout ?? "tabs-left");
			cs(e), l = e;
		} catch (e) {
			if (!vc(e)) throw e;
			c = r;
		}
	}, D = Object.freeze({ observe: () => {
		o || (E(), w());
	} }), O = () => {
		let t = Pa(g());
		if (!t) throw Z(e, "FENNEVIA_FIREFOX_TOOLBAR_WIDGETS_EDIT_UNAVAILABLE", "firefox-toolbar-widgets-edit", "window.Services.prefs");
		return t;
	}, k = (e) => Object.freeze({
		bottom: e.bottomPanelEnabled,
		left: e.leftPanelEnabled,
		right: e.rightPanelEnabled,
		top: !0
	}), A = async (t) => {
		g();
		let r = (t, n, r) => Z(e, "FENNEVIA_FIREFOX_TOOLBAR_WIDGETS_EDIT_" + t, "firefox-toolbar-widgets-edit", n, r), i;
		try {
			i = an(t);
		} catch (e) {
			throw r("INVALID", "toolbar-widgets.edit", e);
		}
		C.flushPending(), s += 1;
		try {
			let e = O(), t = S();
			if (i.type === "set-style") e.setStringPref(ia, xn({
				...d,
				...i.style
			}));
			else if (i.type === "reset-style") e.clearUserPref(ia);
			else if (i.type === "reset-panels") e.clearUserPref(aa);
			else if (i.type === "set-panels") {
				let n = Wt({
					...u ?? Ut(),
					...i.panels
				});
				if (!Na(g())) throw r("UNAVAILABLE", "window.CustomizableUI");
				if (!Fs(t, k(n))) throw r("INVALID", "toolbar-widgets.customize-access");
				e.setStringPref(aa, En(n));
			} else {
				if (i.revision !== C.revision) throw r("STALE", "toolbar-widgets.edit-revision");
				if (c && i.type !== "reset-layout") throw r("UNAVAILABLE", "toolbar-widgets.legacy-layout");
				let e;
				try {
					e = Qs(t, i, C.paletteTargets);
				} catch (e) {
					throw r("INVALID", "toolbar-widgets.composable-layout", e);
				}
				if (e && !Fs(e, k(u ?? Ut()))) throw r("INVALID", "toolbar-widgets.customize-access");
				mc(tc(g()), e, c ? {
					...t,
					adopted: [...new Set(c.adopted)]
				} : t);
			}
			return C.publish(), !0;
		} catch (e) {
			if (_(e)) throw e;
			if (e instanceof $s) throw r("UNAVAILABLE", "window.CustomizableUI", e);
			if (vc(e)) throw r("INVALID", "toolbar-widgets.composable-layout", e);
			if (e instanceof uc) {
				let t = r("ROLLBACK_FAILED", "toolbar-widgets.rollback", e);
				throw n?.(t), t;
			}
			throw r("FAILED", "toolbar-widgets.edit", e);
		} finally {
			--s;
		}
	}, j = _c({
		getWindow: g,
		getSettings: () => {
			if (c) throw new $s();
			return {
				layout: S(),
				style: d,
				panels: u ?? Ut()
			};
		},
		onChanged: () => {
			E(), C.publish();
		}
	});
	function M(t, n) {
		if (g(), typeof n != "function") throw Z(e, "FENNEVIA_FIREFOX_TOOLBAR_WIDGETS_LISTENER_INVALID", "firefox-toolbar-widgets-subscribe", "toolbar-widgets.subscribe");
		t.add(n);
		let r = !0;
		return Object.freeze(() => r ? (r = !1, t.delete(n), !0) : !1);
	}
	let N = Object.freeze({
		transferSettings: j.transfer,
		edit: A,
		async invoke(e, t, n) {
			return C.flushPending(), y.invoke(e, t, n);
		},
		snapshot() {
			return g(), C.snapshot;
		},
		subscribe: (e) => M(p, e),
		subscribePopup: (e) => M(m, e)
	}), ee = () => {
		if (o) return !1;
		o = !0;
		let t;
		for (let e of [
			j.dispose,
			y.dispose,
			C.dispose,
			...f.reverse(),
			h.dispose
		]) try {
			e?.();
		} catch (e) {
			t ??= e;
		}
		if (f.length = 0, p.clear(), m.clear(), a = null, t !== void 0) throw Z(e, "FENNEVIA_FIREFOX_TOOLBAR_WIDGETS_DISPOSE_FAILED", "firefox-toolbar-widgets-dispose", "toolbar-widgets.dispose", t);
		return !0;
	};
	try {
		v();
		let t = g().document;
		f.push(e.subscribe(t, "popupshown", x, ca)), f.push(e.subscribe(t, "popuphidden", b, ca));
		let n = Na(g());
		n && (Reflect.apply(n.addListener, n, [T]), f.push(() => Reflect.apply(n.removeListener, n, [T])));
		let r = Pa(g());
		r && (r.addObserver(oa, D), f.push(() => r.removeObserver(oa, D))), E(), C.publish();
	} catch (e) {
		try {
			ee();
		} catch (t) {
			throw AggregateError([e, t], "FENNEVIA_FIREFOX_TOOLBAR_WIDGETS_CREATE_FAILED", { cause: e });
		}
		throw e;
	}
	return Object.freeze({
		assertRequiredCapabilities: v,
		dispose: ee,
		refresh() {
			return !o && (C.publish(), !0);
		},
		snapshot() {
			return Object.freeze({
				disposed: o,
				pendingActionCount: s,
				revision: C.revision,
				widgetCount: C.widgetCount
			});
		},
		toolbarWidgets: N
	});
}
// src/app/urlbar-coverage-state.ts
var bc = Object.freeze([
	"autoplay",
	"camera",
	"canvas",
	"install",
	"local-network",
	"location",
	"loopback-network",
	"microphone",
	"midi",
	"notifications",
	"persistent-storage",
	"popups",
	"screen",
	"serial",
	"xr"
]), xc = Object.freeze([
	"location",
	"media",
	"serial",
	"xr"
]), Sc = Object.freeze([
	"remote-control",
	"search-mode",
	"persisted-search",
	"recommendation",
	"container",
	"reader-view",
	"picture-in-picture",
	"taskbar-tabs",
	"translations",
	"zoom",
	"split-view",
	"bookmark",
	"extension-actions",
	"other-page-actions",
	"more-page-actions"
]);
new Set(bc), new Set(xc), new Set(Sc);
// src/firefox/urlbar-coverage/support.ts
var Cc = Object.freeze([
	"blocked-permissions-container",
	"identity-permission-box",
	"page-action-buttons"
]), wc = Object.freeze({
	"autoplay-media": "autoplay",
	camera: "camera",
	canvas: "canvas",
	install: "install",
	"local-network": "local-network",
	geo: "location",
	"loopback-network": "loopback-network",
	microphone: "microphone",
	midi: "midi",
	"desktop-notification": "notifications",
	"persistent-storage": "persistent-storage",
	popup: "popups",
	screen: "screen",
	serial: "serial",
	xr: "xr"
}), Tc = Object.freeze([
	Object.freeze({
		id: "geo-sharing-icon",
		kind: "location"
	}),
	Object.freeze({
		id: "webrtc-sharing-icon",
		kind: "media"
	}),
	Object.freeze({
		id: "serial-sharing-icon",
		kind: "serial"
	}),
	Object.freeze({
		id: "xr-sharing-icon",
		kind: "xr"
	})
]), Ec = Object.freeze([
	Object.freeze({
		id: "contextual-feature-recommendation",
		kind: "recommendation"
	}),
	Object.freeze({
		id: "userContext-icons",
		kind: "container"
	}),
	Object.freeze({
		id: "reader-mode-button",
		kind: "reader-view"
	}),
	Object.freeze({
		id: "picture-in-picture-button",
		kind: "picture-in-picture"
	}),
	Object.freeze({
		id: "taskbar-tabs-button",
		kind: "taskbar-tabs"
	}),
	Object.freeze({
		id: "translations-button",
		kind: "translations"
	}),
	Object.freeze({
		id: "urlbar-zoom-button",
		kind: "zoom"
	}),
	Object.freeze({
		id: "split-view-button",
		kind: "split-view"
	}),
	Object.freeze({
		id: "star-button-box",
		kind: "bookmark"
	})
]), Dc = new Set([
	"contextual-feature-recommendation",
	"pageActionButton",
	"picture-in-picture-button",
	"reader-mode-button",
	"split-view-button",
	"star-button-box",
	"taskbar-tabs-button",
	"translations-button",
	"urlbar-zoom-button",
	"userContext-icons"
]), Oc = (e) => typeof e == "object" && !!e, kc = (e) => typeof e == "function", Ac = (e) => Oc(e) && kc(e.getAttribute) && kc(e.hasAttribute), jc = (e) => Oc(e) && kc(e.getElementById), Mc = (e) => jc(e.document) ? e.document : null, Nc = (e, t) => {
	let n = Mc(e);
	return n ? Reflect.apply(n.getElementById, n, [t]) : void 0;
}, Pc = (e) => Mc(e)?.documentElement, Fc = Object.freeze([
	Object.freeze({
		isAvailable: kc,
		name: "firefox.urlbar-coverage-native-access",
		read: (e) => e.openLocation,
		symbol: "window.openLocation"
	}),
	Object.freeze({
		isAvailable: kc,
		name: "firefox.urlbar-coverage-mutation-observer",
		read: (e) => e.MutationObserver,
		symbol: "window.MutationObserver"
	}),
	Object.freeze({
		isAvailable: Ac,
		name: "firefox.urlbar-coverage-urlbar-state",
		read: (e) => e.gURLBar,
		symbol: "window.gURLBar.hasAttribute"
	}),
	Object.freeze({
		isAvailable: Ac,
		name: "firefox.urlbar-coverage-window-state",
		read: Pc,
		symbol: "document.documentElement.hasAttribute"
	}),
	...Cc.map((e) => Object.freeze({
		isAvailable: Ac,
		name: `firefox.urlbar-coverage-${e}`,
		read: (t) => Nc(t, e),
		symbol: `document.elements[${e}]`
	}))
]), Ic = (e, t) => Object.freeze([...Fc.map((t) => {
	let n = !1, r;
	try {
		n = t.isAvailable(t.read(e));
	} catch (e) {
		r = e;
	}
	return Object.freeze({
		...r === void 0 ? {} : { cause: r },
		snapshot: Object.freeze({
			available: n,
			name: t.name,
			requirement: "required",
			symbol: t.symbol
		})
	});
}), Object.freeze({ snapshot: Object.freeze({
	available: kc(t),
	name: "firefox.urlbar-coverage-native-ui-handoff",
	requirement: "required",
	symbol: "nativeUi.revealForUrlbar"
}) })]), Lc = (e) => {
	let t = e.snapshot();
	return Object.freeze({
		buildId: t.buildId,
		firefoxVersion: t.firefoxVersion,
		windowKind: t.windowKind
	});
}, Rc = (e, t, n, r, i) => new g({
	cause: i,
	code: t,
	context: Lc(e),
	phase: n,
	symbol: r
}), zc = (e, t) => {
	let n = Reflect.apply(e.getAttribute, e, [t]);
	return typeof n == "string" ? n : null;
}, Bc = (e, t) => !!Reflect.apply(e.hasAttribute, e, [t]), Vc = (e) => {
	if (e.hidden === !0) return !1;
	let t = zc(e, "hidden");
	return t !== null && t !== "false" ? !1 : zc(e, "collapsed") !== "true";
}, Hc = (e) => {
	let t = e.children;
	return Object.freeze(!t || typeof t != "object" && !Array.isArray(t) ? [] : Array.from(t));
}, Uc = (e, t) => {
	let n = e.classList;
	return Oc(n) && kc(n.contains) && !!Reflect.apply(n.contains, n, [t]);
}, Wc = (e, t) => e.permissions.available === t.permissions.available && e.permissions.hasPermissions === t.permissions.hasPermissions && e.permissions.blocked.length === t.permissions.blocked.length && e.permissions.blocked.every((e, n) => e === t.permissions.blocked[n]) && e.permissions.sharing.length === t.permissions.sharing.length && e.permissions.sharing.every((e, n) => e === t.permissions.sharing[n]) && e.items.length === t.items.length && e.items.every((e, n) => e === t.items[n]);
// src/firefox/urlbar-coverage/controller.ts
function Gc({ boundary: e, onError: t, requestNativeUiReveal: n, window: r }) {
	if (e.assertOwnsWindow(r), !Oc(r) || typeof t != "function" || typeof n != "function") throw Rc(e, "FENNEVIA_FIREFOX_URLBAR_COVERAGE_OPTIONS_INVALID", "firefox-urlbar-coverage-create", "window");
	let i = r, a = !1, o = null, s = 0, c = null, l = Object.freeze({
		items: Object.freeze([]),
		permissions: Object.freeze({
			available: !1,
			blocked: Object.freeze([]),
			hasPermissions: !1,
			sharing: Object.freeze([])
		})
	}), u = new Set(), d = () => {
		if (a || !i) throw Rc(e, "FENNEVIA_FIREFOX_URLBAR_COVERAGE_DISPOSED", "firefox-urlbar-coverage-access", "window.gURLBar");
		if (o) throw o;
		return e.assertOwnsWindow(i), i;
	}, f = (t) => {
		let n = Nc(d(), t);
		if (!Ac(n)) throw Rc(e, "FENNEVIA_FIREFOX_URLBAR_COVERAGE_CAPABILITY_MISSING", "firefox-urlbar-coverage-snapshot", `document.elements[${t}]`);
		return n;
	}, p = () => {
		let t = d().gURLBar;
		if (!Ac(t)) throw Rc(e, "FENNEVIA_FIREFOX_URLBAR_COVERAGE_CAPABILITY_MISSING", "firefox-urlbar-coverage-snapshot", "window.gURLBar.hasAttribute");
		return t;
	}, m = () => {
		let t = Pc(d());
		if (!Ac(t)) throw Rc(e, "FENNEVIA_FIREFOX_URLBAR_COVERAGE_CAPABILITY_MISSING", "firefox-urlbar-coverage-snapshot", "document.documentElement.hasAttribute");
		return t;
	}, h = () => {
		let t = Ic(d(), n), r = t.find((e) => !e.snapshot.available);
		if (r) throw Rc(e, "FENNEVIA_FIREFOX_URLBAR_COVERAGE_CAPABILITY_MISSING", "firefox-urlbar-coverage-capability", r.snapshot.symbol, r.cause);
		return Object.freeze(t.map((e) => e.snapshot));
	}, g = () => {
		let e = p(), t = f("identity-permission-box"), n = Object.freeze(Tc.flatMap(({ id: e, kind: t }) => {
			let n = Nc(d(), e);
			return Ac(n) && Bc(n, "sharing") ? [t] : [];
		}));
		if (!(zc(e, "pageproxystate") === "valid" || Bc(e, "persistsearchterms") || n.length > 0)) return Object.freeze({
			available: !1,
			blocked: Object.freeze([]),
			hasPermissions: !1,
			sharing: Object.freeze([])
		});
		let r = Bc(t, "hasPermissions"), i = Object.freeze(r ? Hc(f("blocked-permissions-container")).flatMap((e) => {
			if (!Ac(e) || !Bc(e, "showing")) return [];
			let t = zc(e, "data-permission-id"), n = t ? wc[t] : void 0;
			return n ? [n] : [];
		}) : []);
		return Object.freeze({
			available: !0,
			blocked: i,
			hasPermissions: r,
			sharing: n
		});
	}, v = () => {
		let e = d(), t = p(), n = new Set();
		Bc(m(), "remotecontrol") && n.add("remote-control"), Bc(t, "searchmode") && n.add("search-mode"), Bc(t, "persistsearchterms") && n.add("persisted-search");
		for (let { id: t, kind: r } of Ec) {
			let i = Nc(e, t);
			Ac(i) && Vc(i) && n.add(r);
		}
		let r = Nc(e, "pageActionButton");
		Ac(r) && Bc(r, "multiple-children") && n.add("more-page-actions");
		for (let e of Hc(f("page-action-buttons"))) {
			if (!Ac(e) || !Vc(e) || !Uc(e, "urlbar-page-action")) continue;
			let t = typeof e.id == "string" ? e.id : "";
			Dc.has(t) || (Uc(e, "urlbar-addon-page-action") ? n.add("extension-actions") : Bc(e, "actionid") && n.add("other-page-actions"));
		}
		return Object.freeze(Sc.filter((e) => n.has(e)));
	}, y = () => Object.freeze({
		items: v(),
		permissions: g()
	}), x = () => {
		let n = Object.freeze({
			revision: s,
			snapshot: l,
			type: "snapshot"
		});
		for (let r of Array.from(u)) try {
			r(n);
		} catch (n) {
			t(Rc(e, "FENNEVIA_FIREFOX_URLBAR_COVERAGE_SUBSCRIBER_FAILED", "firefox-urlbar-coverage-notify", "urlbarCoverage.subscribe", n));
		}
	}, S = (e) => {
		let t = y();
		return Wc(l, t) && s > 0 ? !1 : (l = t, s += 1, e && x(), !0);
	}, C = (n) => {
		o = _(n) ? n : Rc(e, "FENNEVIA_FIREFOX_URLBAR_COVERAGE_EVENT_FAILED", "firefox-urlbar-coverage-event", "window.MutationObserver", n), t(o);
	}, w = Object.freeze({
		openNativeUrlbar() {
			let t = d(), r = t.openLocation;
			if (!kc(r)) throw Rc(e, "FENNEVIA_FIREFOX_URLBAR_COVERAGE_CAPABILITY_MISSING", "firefox-urlbar-native-access", "window.openLocation");
			try {
				if (n() !== !0) throw Rc(e, "FENNEVIA_FIREFOX_URLBAR_NATIVE_UI_HANDOFF_REJECTED", "firefox-urlbar-native-access", "nativeUi.revealForUrlbar");
				return Reflect.apply(r, t, []), !0;
			} catch (t) {
				throw _(t) ? t : Rc(e, "FENNEVIA_FIREFOX_URLBAR_NATIVE_ACCESS_FAILED", "firefox-urlbar-native-access", "window.openLocation", t);
			}
		},
		snapshot() {
			return d(), l;
		},
		subscribe(t) {
			if (d(), typeof t != "function") throw Rc(e, "FENNEVIA_FIREFOX_URLBAR_COVERAGE_LISTENER_INVALID", "firefox-urlbar-coverage-subscribe", "urlbarCoverage.subscribe");
			return u.add(t), b(() => {
				u.delete(t);
			});
		}
	});
	try {
		e.assertRequiredCapabilities(), h(), S(!1);
		let t = d().MutationObserver;
		c = new t(() => {
			if (!(a || o)) try {
				S(!0);
			} catch (e) {
				C(e);
			}
		}), c.observe(m(), {
			attributeFilter: ["remotecontrol"],
			attributes: !0
		}), c.observe(p(), {
			attributeFilter: [
				"pageproxystate",
				"persistsearchterms",
				"searchmode"
			],
			attributes: !0
		}), c.observe(f("identity-permission-box"), {
			attributeFilter: [
				"collapsed",
				"hasPermissions",
				"hasSharingIcon",
				"hidden",
				"paused",
				"sharing",
				"showing"
			],
			attributes: !0,
			subtree: !0
		}), c.observe(f("page-action-buttons"), {
			attributeFilter: [
				"actionid",
				"class",
				"collapsed",
				"disabled",
				"hidden",
				"multiple-children"
			],
			attributes: !0,
			childList: !0,
			subtree: !0
		});
	} catch (n) {
		a = !0;
		try {
			c?.disconnect();
		} catch (n) {
			t(Rc(e, "FENNEVIA_FIREFOX_URLBAR_COVERAGE_DISPOSE_FAILED", "firefox-urlbar-coverage-dispose", "window.MutationObserver.disconnect", n));
		}
		throw c = null, i = null, n;
	}
	return Object.freeze({
		assertRequiredCapabilities: h,
		dispose() {
			if (a) return !1;
			a = !0;
			let t;
			try {
				c?.disconnect();
			} catch (e) {
				t = e;
			}
			if (c = null, u.clear(), i = null, t !== void 0) throw Rc(e, "FENNEVIA_FIREFOX_URLBAR_COVERAGE_DISPOSE_FAILED", "firefox-urlbar-coverage-dispose", "window.MutationObserver.disconnect", t);
			return !0;
		},
		snapshot() {
			return Object.freeze({
				disposed: a,
				failed: o !== null,
				revision: s,
				subscriberCount: u.size
			});
		},
		urlbarCoverage: w
	});
}
// src/app/urlbar-suggestions-state.ts
var Kc = 1024, qc = 2048, Jc = Object.freeze([
	"tab-switch",
	"search",
	"url",
	"keyword",
	"omnibox",
	"remote-tab",
	"tip",
	"dynamic",
	"restrict",
	"ai-chat",
	"unknown"
]), Yc = Object.freeze([
	"bookmarks",
	"history",
	"search",
	"tabs",
	"other-local",
	"other-network",
	"addon",
	"actions",
	"unknown"
]), Xc = Object.freeze(["direct", "native"]), Zc = Object.freeze([
	"idle",
	"querying",
	"results",
	"empty",
	"failed"
]);
new Set(Jc), new Set(Yc), new Set(Xc), new Set(Zc);
function Qc(e) {
	let t = Error(e);
	return t.name = "FenneviaUrlbarSuggestionsStateError", Object.defineProperties(t, {
		fenneviaCode: {
			enumerable: !1,
			value: e
		},
		fenneviaPhase: {
			enumerable: !1,
			value: "urlbar-suggestions-state"
		}
	}), t;
}
function $c(e) {
	if (!e || typeof e != "object" || e.kind !== "keyboard" && e.kind !== "pointer" || e.button !== 0 && e.button !== 1 || typeof e.altKey != "boolean" || typeof e.ctrlKey != "boolean" || typeof e.metaKey != "boolean" || typeof e.shiftKey != "boolean" || e.kind === "keyboard" && e.button !== 0) throw Qc("FENNEVIA_URLBAR_SUGGESTIONS_GESTURE_INVALID");
	return Object.freeze({
		altKey: e.altKey,
		button: e.button,
		ctrlKey: e.ctrlKey,
		kind: e.kind,
		metaKey: e.metaKey,
		shiftKey: e.shiftKey
	});
}
// src/firefox/urlbar-suggestions/support.ts
var el = Object.freeze({
	TAB_SWITCH: 1,
	SEARCH: 2,
	URL: 3,
	KEYWORD: 4,
	OMNIBOX: 5,
	REMOTE_TAB: 6,
	TIP: 7,
	DYNAMIC: 8,
	RESTRICT: 9,
	AI_CHAT: 10
}), tl = Object.freeze({
	BOOKMARKS: 1,
	HISTORY: 2,
	SEARCH: 3,
	TABS: 4,
	OTHER_LOCAL: 5,
	OTHER_NETWORK: 6,
	ADDON: 7,
	ACTIONS: 8
}), nl = Object.freeze({
	[el.TAB_SWITCH]: "tab-switch",
	[el.SEARCH]: "search",
	[el.URL]: "url",
	[el.KEYWORD]: "keyword",
	[el.OMNIBOX]: "omnibox",
	[el.REMOTE_TAB]: "remote-tab",
	[el.TIP]: "tip",
	[el.DYNAMIC]: "dynamic",
	[el.RESTRICT]: "restrict",
	[el.AI_CHAT]: "ai-chat"
}), rl = Object.freeze({
	[tl.BOOKMARKS]: "bookmarks",
	[tl.HISTORY]: "history",
	[tl.SEARCH]: "search",
	[tl.TABS]: "tabs",
	[tl.OTHER_LOCAL]: "other-local",
	[tl.OTHER_NETWORK]: "other-network",
	[tl.ADDON]: "addon",
	[tl.ACTIONS]: "actions"
}), il = new Set([
	el.TAB_SWITCH,
	el.SEARCH,
	el.URL,
	el.KEYWORD,
	el.OMNIBOX,
	el.REMOTE_TAB
]), al = (e) => typeof e == "object" && !!e || typeof e == "function", ol = (e) => typeof e == "function", sl = (e) => typeof e == "function", cl = (e) => al(e) && ol(e.close) && ol(e.telemetryTypeFromElement), ll = (e) => al(e) && typeof e.value == "string" && al(e.controller) && cl(e.view) && ol(e.startQuery) && ol(e.pickResult) && ol(e.handleRevert), ul = (e) => {
	let t = e.parentController;
	return al(t) ? t : e;
}, dl = (e) => al(e) && ol(e.startQuery) && ol(e.cancelQuery), fl = (e) => {
	let t = e.gURLBar, n = e.gBrowser;
	if (!ll(t) || !al(n)) return null;
	let r = t.controller, i = ul(r), a = i.manager, o = n.selectedBrowser;
	return !dl(a) || !al(o) ? null : Object.freeze({
		input: t,
		manager: a,
		nativeController: r,
		parentController: i,
		selectedBrowser: o
	});
}, pl = Object.freeze([
	Object.freeze({
		isAvailable: ll,
		name: "firefox.urlbar-suggestions-input",
		read: (e) => e.gURLBar,
		symbol: "window.gURLBar.startQuery"
	}),
	Object.freeze({
		isAvailable: (e) => al(e) ? dl(ul(e).manager) : !1,
		name: "firefox.urlbar-suggestions-manager",
		read: (e) => al(e.gURLBar) ? e.gURLBar.controller : void 0,
		symbol: "window.gURLBar.controller.parentController.manager.startQuery"
	}),
	Object.freeze({
		isAvailable: al,
		name: "firefox.urlbar-suggestions-selected-browser",
		read: (e) => al(e.gBrowser) ? e.gBrowser.selectedBrowser : void 0,
		symbol: "window.gBrowser.selectedBrowser"
	}),
	Object.freeze({
		isAvailable: sl,
		name: "firefox.urlbar-suggestions-keyboard-event",
		read: (e) => e.KeyboardEvent,
		symbol: "window.KeyboardEvent"
	}),
	Object.freeze({
		isAvailable: sl,
		name: "firefox.urlbar-suggestions-mouse-event",
		read: (e) => e.MouseEvent,
		symbol: "window.MouseEvent"
	})
]), ml = (e) => Object.freeze(pl.map((t) => {
	let n = !1, r;
	try {
		n = t.isAvailable(t.read(e));
	} catch (e) {
		r = e;
	}
	return Object.freeze({
		...r === void 0 ? {} : { cause: r },
		snapshot: Object.freeze({
			available: n,
			name: t.name,
			requirement: "required",
			symbol: t.symbol
		})
	});
})), hl = (e) => {
	let t = e.snapshot();
	return Object.freeze({
		buildId: t.buildId,
		firefoxVersion: t.firefoxVersion,
		windowKind: t.windowKind
	});
}, gl = (e, t, n, r, i) => new g({
	cause: i,
	code: t,
	context: hl(e),
	phase: n,
	symbol: r
}), _l = (e, t) => {
	if (typeof e != "string") return "";
	let n = "";
	for (let r of e.slice(0, t)) {
		let e = r.charCodeAt(0);
		n += e <= 8 || e === 11 || e === 12 || e >= 14 && e <= 31 || e === 127 ? " " : r;
	}
	return n;
}, vl = (e) => al(e.payload) ? e.payload : Object.create(null), yl = (e, t, n = !1) => {
	if (!ol(e.getDisplayableValueAndHighlights)) return "";
	try {
		let r = Reflect.apply(e.getDisplayableValueAndHighlights, e, [t, ...n ? [{ isURL: !0 }] : []]);
		return al(r) ? _l(r.value, 2048) : "";
	} catch {
		return "";
	}
}, bl = (e, t) => {
	for (let n of e) {
		let e = _l(n, t);
		if (e.length > 0) return e;
	}
	return "";
}, xl = (e) => {
	let t;
	try {
		t = e.icon;
	} catch {
		return null;
	}
	if (typeof t != "string" || t.length === 0 || t.length > 2048) return null;
	let n = _l(t, qc);
	return n === t && (/^(?:chrome|resource|moz-extension|page-icon|moz-page-thumb):/iu.test(n) || /^data:image\/(?:png|gif|jpeg|webp);base64,[a-z0-9+/=]+$/iu.test(n)) ? n : null;
}, Sl = (e) => Number.isInteger(e) ? nl[e] ?? "unknown" : "unknown", Cl = (e) => Number.isInteger(e) ? rl[e] ?? "unknown" : "unknown", wl = (e, t) => Number.parseInt(t, 10) >= 155 && vl(e).providesSearchMode ? "native" : Number.isInteger(e.type) && il.has(e.type) ? "direct" : "native", Tl = (e, t, n) => {
	let r = vl(e), i = yl(e, "title"), a = yl(e, "url", !0), o = bl([
		r.text,
		i,
		r.title,
		r.suggestion,
		r.query,
		r.input,
		a,
		r.url
	], 512), s = bl([
		r.description,
		r.subtitle,
		r.device,
		r.engine,
		r.content,
		a === o ? "" : a
	], Kc);
	return Object.freeze({
		description: s,
		execution: wl(e, n),
		heuristic: e.heuristic === !0,
		icon: xl(e),
		source: Cl(e.source),
		title: o,
		token: t,
		type: Sl(e.type)
	});
};
// src/firefox/urlbar-suggestions/controller.ts
function El({ boundary: e, onError: t, window: n }) {
	if (e.assertOwnsWindow(n), !al(n) || typeof t != "function") throw gl(e, "FENNEVIA_FIREFOX_URLBAR_SUGGESTIONS_OPTIONS_INVALID", "firefox-urlbar-suggestions-create", "window.gURLBar");
	let r = n, i = !1, a = 0, o = 0, s = !1, c = null, l = Object.freeze({
		available: !0,
		phase: "idle",
		queryRevision: 0,
		results: Object.freeze([])
	}), u = new Set(), d = e.createHandleRegistry("urlbar-result"), f = new Map(), p = () => {
		if (i || !r) throw gl(e, "FENNEVIA_FIREFOX_URLBAR_SUGGESTIONS_DISPOSED", "firefox-urlbar-suggestions-access", "window.gURLBar");
		return e.assertOwnsWindow(r), r;
	}, m = () => {
		let t = ml(p()), n = t.find((e) => !e.snapshot.available);
		if (n) throw gl(e, "FENNEVIA_FIREFOX_URLBAR_SUGGESTIONS_CAPABILITY_MISSING", "firefox-urlbar-suggestions-capability", n.snapshot.symbol, n.cause);
		return Object.freeze(t.map((e) => e.snapshot));
	}, h = () => {
		let t = fl(p());
		if (!t) throw gl(e, "FENNEVIA_FIREFOX_URLBAR_SUGGESTIONS_CAPABILITY_MISSING", "firefox-urlbar-suggestions-access", "window.gURLBar.controller.parentController.manager");
		return t;
	}, g = () => {
		let n = Object.freeze({
			revision: a,
			snapshot: l,
			type: "snapshot"
		});
		for (let r of Array.from(u)) try {
			r(n);
		} catch (n) {
			t(gl(e, "FENNEVIA_FIREFOX_URLBAR_SUGGESTIONS_SUBSCRIBER_FAILED", "firefox-urlbar-suggestions-notify", "urlbarSuggestions.subscribe", n));
		}
	}, _ = (e, t = Object.freeze([])) => {
		l = Object.freeze({
			available: !0,
			phase: e,
			queryRevision: o,
			results: Object.freeze([...t])
		}), a += 1, g();
	}, v = () => {
		for (let e of f.keys()) try {
			d.release(e);
		} catch {}
		f.clear();
	}, y = (n) => {
		if (!n) return !1;
		c === n && (c = null);
		try {
			Reflect.apply(n.manager.cancelQuery, n.manager, [n.context]);
		} catch (n) {
			t(gl(e, "FENNEVIA_FIREFOX_URLBAR_SUGGESTIONS_CANCEL_FAILED", "firefox-urlbar-suggestions-cancel", "UrlbarProvidersManager.cancelQuery", n));
		}
		return !0;
	}, x = (n, r, i, a, o) => {
		n && c !== n || (y(n ?? c), v(), _("failed"), t(gl(e, r, i, a, o)));
	}, S = (t, n, r) => {
		let a = c;
		if (i || !a || a.context !== t || a.revision !== r || o !== r) return;
		let s = Array.isArray(t.results) ? t.results.slice(0, 20) : [], l = [], u = new Set();
		v();
		for (let t of s) {
			if (!al(t) || u.has(t)) continue;
			u.add(t);
			let i = t, a = d.register(i), o;
			try {
				o = Tl(i, a, e.snapshot().firefoxVersion);
			} catch (e) {
				throw d.release(a), e;
			}
			f.set(a, Object.freeze({
				execution: o.execution,
				input: n.input,
				manager: n.manager,
				queryRevision: r,
				result: i
			})), l.push(o);
		}
		l.length > 0 ? _("results", l) : _("querying");
	}, C = (e, t, n) => {
		let r = Object.freeze({
			get isOpen() {
				return !1;
			},
			get selectedElement() {
				return null;
			},
			get selectedResult() {
				return null;
			},
			get visibleResults() {
				return Array.isArray(t.results) ? t.results : [];
			}
		});
		return new Proxy(e.parentController, { get(i, a) {
			if (a === "receiveResults") return (r) => {
				if (r === t) try {
					S(t, e, n);
				} catch (e) {
					x(c, "FENNEVIA_FIREFOX_URLBAR_SUGGESTIONS_RESULT_FAILED", "firefox-urlbar-suggestions-result", "UrlbarParentController.receiveResults", e);
				}
			};
			if (a === "view") return r;
			let o = Reflect.get(i, a, i);
			return ol(o) ? o.bind(i) : o;
		} });
	}, w = (n) => {
		try {
			Reflect.apply(n.manager.cancelQuery, n.manager, [n.context]);
		} catch (n) {
			t(gl(e, "FENNEVIA_FIREFOX_URLBAR_SUGGESTIONS_CANCEL_FAILED", "firefox-urlbar-suggestions-finish", "UrlbarProvidersManager.cancelQuery", n));
		}
		if (c !== n) return;
		c = null;
		let r = n.retryZeroPrefixOnEmpty && o === n.revision && l.phase === "querying";
		if (n.retryZeroPrefixOnEmpty && (s = !0), r) try {
			D("", !1);
		} catch (e) {
			x(null, "FENNEVIA_FIREFOX_URLBAR_SUGGESTIONS_QUERY_FAILED", "firefox-urlbar-suggestions-query", "window.gURLBar.startQuery", e);
		}
		else o === n.revision && l.phase === "querying" && _("empty");
	}, T = (t, n, r, i = !1) => {
		if (!al(t)) throw gl(e, "FENNEVIA_FIREFOX_URLBAR_SUGGESTIONS_CONTEXT_INVALID", "firefox-urlbar-suggestions-query", "UrlbarQueryContext");
		y(c);
		let a = Object.freeze({
			context: t,
			input: n.input,
			manager: n.manager,
			retryZeroPrefixOnEmpty: i,
			revision: r
		});
		c = a;
		let o = C(n, t, r), s;
		try {
			s = Reflect.apply(n.manager.startQuery, n.manager, [t, o]);
		} catch (e) {
			x(a, "FENNEVIA_FIREFOX_URLBAR_SUGGESTIONS_QUERY_FAILED", "firefox-urlbar-suggestions-query", "UrlbarProvidersManager.startQuery", e);
			return;
		}
		Promise.resolve(s).then(() => w(a), (e) => x(a, "FENNEVIA_FIREFOX_URLBAR_SUGGESTIONS_QUERY_FAILED", "firefox-urlbar-suggestions-query", "UrlbarProvidersManager.startQuery", e));
	}, E = (t, n, r) => {
		let i = new Proxy(t.nativeController, { get(e, t) {
			if (t === "cancelQuery") return () => y(c);
			if (t === "startQuery") return (e) => n(e);
			let r = Reflect.get(e, t, e);
			return ol(r) ? r.bind(e) : r;
		} }), a, o = !1, s;
		try {
			if (t.input.controller = i, t.input.controller !== i) throw gl(e, "FENNEVIA_FIREFOX_URLBAR_SUGGESTIONS_PROXY_REJECTED", "firefox-urlbar-suggestions-proxy", "window.gURLBar.controller");
			s = r();
		} catch (e) {
			a = e, o = !0;
		}
		let l, u = !1;
		try {
			if (t.input.controller = t.nativeController, t.input.controller !== t.nativeController) throw gl(e, "FENNEVIA_FIREFOX_URLBAR_SUGGESTIONS_PROXY_RESTORE_FAILED", "firefox-urlbar-suggestions-proxy", "window.gURLBar.controller");
		} catch (e) {
			l = e, u = !0;
		}
		if (u) throw l;
		if (o) throw a;
		return s;
	};
	function D(t, n = !0) {
		let r = h();
		y(c), v(), o += 1;
		let i = o;
		_("querying"), r.input.value = t;
		let a = r.input.value.slice(0, Pr);
		typeof r.input.selectionStart == "number" && (r.input.selectionStart = a.length), typeof r.input.selectionEnd == "number" && (r.input.selectionEnd = a.length);
		let l = !1;
		try {
			if (E(r, (e) => {
				l = !0, T(e, r, i, n && !s && t.length === 0);
			}, () => Reflect.apply(r.input.startQuery, r.input, [Object.freeze({
				allowAutofill: a.length > 0,
				searchString: a
			})])), !l) throw gl(e, "FENNEVIA_FIREFOX_URLBAR_SUGGESTIONS_CONTEXT_MISSING", "firefox-urlbar-suggestions-query", "window.gURLBar.startQuery");
			return !0;
		} catch (e) {
			return x(c, "FENNEVIA_FIREFOX_URLBAR_SUGGESTIONS_QUERY_FAILED", "firefox-urlbar-suggestions-query", "window.gURLBar.startQuery", e), !1;
		}
	}
	let O = (n) => {
		let r = c !== null || f.size > 0 || l.phase !== "idle", i = c?.input;
		if (y(c), v(), n && r) try {
			let e = i ?? h().input;
			Reflect.apply(e.handleRevert, e, []);
		} catch (n) {
			t(gl(e, "FENNEVIA_FIREFOX_URLBAR_SUGGESTIONS_REVERT_FAILED", "firefox-urlbar-suggestions-cancel", "window.gURLBar.handleRevert", n));
		}
		return (l.phase !== "idle" || l.results.length > 0) && _("idle"), r;
	}, k = (t) => {
		let n = p(), r = {
			altKey: t.altKey,
			bubbles: !0,
			button: t.button,
			cancelable: !0,
			ctrlKey: t.ctrlKey,
			metaKey: t.metaKey,
			shiftKey: t.shiftKey,
			view: n
		};
		if (t.kind === "pointer") {
			let t = n.MouseEvent;
			if (!t) throw gl(e, "FENNEVIA_FIREFOX_URLBAR_SUGGESTIONS_CAPABILITY_MISSING", "firefox-urlbar-suggestions-execute", "window.MouseEvent");
			return new t("click", r);
		}
		let i = n.KeyboardEvent;
		if (!i) throw gl(e, "FENNEVIA_FIREFOX_URLBAR_SUGGESTIONS_CAPABILITY_MISSING", "firefox-urlbar-suggestions-execute", "window.KeyboardEvent");
		return new i("keydown", {
			...r,
			code: "Enter",
			key: "Enter"
		});
	}, A = Object.freeze({
		cancel: () => O(!0),
		execute: (t, n) => {
			let r, i;
			try {
				r = $c(n), i = d.resolve(t);
			} catch {
				return Object.freeze({ status: "rejected" });
			}
			let a = f.get(t);
			if (!a || a.result !== i || a.queryRevision !== o) return Object.freeze({ status: "rejected" });
			if (a.execution === "native") return Object.freeze({ status: "native-required" });
			let s;
			try {
				s = h();
			} catch (e) {
				return x(c, "FENNEVIA_FIREFOX_URLBAR_SUGGESTIONS_EXECUTE_FAILED", "firefox-urlbar-suggestions-execute", "window.gURLBar.pickResult", e), Object.freeze({ status: "native-required" });
			}
			if (s.input !== a.input || s.manager !== a.manager) return Object.freeze({ status: "rejected" });
			y(c);
			let l = !1, u = s.input.searchMode;
			try {
				let t = k(r), n;
				if (Number.parseInt(e.snapshot().firefoxVersion, 10) >= 155) {
					let r = s.selectedBrowser.browserId;
					if (typeof r != "number" || !Number.isSafeInteger(r) || r <= 0) throw gl(e, "FENNEVIA_FIREFOX_URLBAR_SUGGESTIONS_CAPABILITY_MISSING", "firefox-urlbar-suggestions-execute", "window.gBrowser.selectedBrowser.browserId");
					n = [{
						result: i,
						event: t,
						browserId: r
					}];
				} else n = [
					i,
					t,
					null,
					s.selectedBrowser
				];
				if (E(s, (e) => {
					l = !0, v(), o += 1, _("querying"), T(e, s, o);
				}, () => Reflect.apply(s.input.pickResult, s.input, n)), !l && s.input.searchMode !== u) {
					let e = typeof s.input.value == "string" ? s.input.value.slice(0, Pr) : "";
					v(), o += 1, _("querying"), E(s, (e) => {
						l = !0, T(e, s, o);
					}, () => Reflect.apply(s.input.startQuery, s.input, [Object.freeze({
						allowAutofill: e.length > 0,
						searchString: e
					})]));
				}
			} catch (e) {
				return x(c, "FENNEVIA_FIREFOX_URLBAR_SUGGESTIONS_EXECUTE_FAILED", "firefox-urlbar-suggestions-execute", "window.gURLBar.pickResult", e), Object.freeze({ status: "native-required" });
			}
			return l ? Object.freeze({ status: "continued" }) : (v(), _("idle"), Object.freeze({ status: "committed" }));
		},
		prepareNativeHandoff: () => O(!1),
		query(t) {
			if (p(), typeof t != "string" || t.length > 4096) throw gl(e, "FENNEVIA_FIREFOX_URLBAR_SUGGESTIONS_QUERY_INVALID", "firefox-urlbar-suggestions-query", "window.gURLBar.value");
			return D(t);
		},
		snapshot() {
			return p(), l;
		},
		subscribe(t) {
			if (p(), typeof t != "function") throw gl(e, "FENNEVIA_FIREFOX_URLBAR_SUGGESTIONS_LISTENER_INVALID", "firefox-urlbar-suggestions-subscribe", "urlbarSuggestions.subscribe");
			return u.add(t), b(() => u.delete(t));
		}
	});
	try {
		e.assertRequiredCapabilities(), m(), h();
	} catch (e) {
		throw i = !0, f.clear(), d.dispose(), r = null, e;
	}
	return Object.freeze({
		assertRequiredCapabilities: m,
		dispose() {
			return !i && (u.clear(), O(!0), d.dispose(), i = !0, r = null, !0);
		},
		snapshot() {
			return Object.freeze({
				activeQuery: c !== null,
				disposed: i,
				queryRevision: o,
				resultCount: d.snapshot().activeHandleCount,
				revision: a,
				subscriberCount: u.size
			});
		},
		urlbarSuggestions: A
	});
}
// src/app/window-controls-state.ts
var Dl = Object.freeze([
	"close",
	"minimize",
	"toggle-maximize"
]), Ol = new Set(Dl);
function kl(e) {
	return typeof e == "string" && Ol.has(e);
}
// src/firefox/window-controls.ts
var Al = (e) => typeof e == "object" && !!e, jl = (e) => typeof e == "function", Ml = (e, t) => {
	let n = e.document;
	if (Al(n) && jl(n.getElementById)) return Reflect.apply(n.getElementById, n, [t]);
}, Nl = (e) => Object.freeze(e), Pl = Object.freeze([
	Nl({
		isAvailable: jl,
		name: "window-controls.minimize",
		read: (e) => e.minimize,
		symbol: "window.minimize"
	}),
	Nl({
		isAvailable: jl,
		name: "window-controls.maximize",
		read: (e) => e.maximize,
		symbol: "window.maximize"
	}),
	Nl({
		isAvailable: jl,
		name: "window-controls.restore",
		read: (e) => e.restore,
		symbol: "window.restore"
	}),
	Nl({
		isAvailable: (e) => typeof e == "number",
		name: "window-controls.window-state",
		read: (e) => e.windowState,
		symbol: "window.windowState"
	}),
	Nl({
		isAvailable: (e) => typeof e == "number",
		name: "window-controls.state-maximized",
		read: (e) => e.STATE_MAXIMIZED,
		symbol: "window.STATE_MAXIMIZED"
	}),
	Nl({
		isAvailable: jl,
		name: "window-controls.sizemode-events",
		read: (e) => e.addEventListener,
		symbol: "window.addEventListener"
	}),
	Nl({
		isAvailable: (e) => Al(e) && jl(e.doCommand),
		name: "window-controls.close-command",
		read: (e) => Ml(e, "cmd_closeWindow"),
		symbol: "document.cmd_closeWindow.doCommand"
	})
]), Fl = (e) => Object.freeze(Pl.map((t) => {
	let n = !1, r;
	try {
		n = t.isAvailable(t.read(e));
	} catch (e) {
		r = e;
	}
	return Object.freeze({
		...r === void 0 ? {} : { cause: r },
		snapshot: Object.freeze({
			available: n,
			name: t.name,
			requirement: "required",
			symbol: t.symbol
		})
	});
})), Il = (e) => {
	let t = e.snapshot();
	return Object.freeze({
		buildId: t.buildId,
		firefoxVersion: t.firefoxVersion,
		windowKind: t.windowKind
	});
}, Ll = (e, t, n, r, i) => new g({
	cause: i,
	code: t,
	context: Il(e),
	phase: n,
	symbol: r
}), Rl = (e) => {
	let t = e.windowState === e.STATE_MAXIMIZED || typeof e.STATE_FULLSCREEN == "number" && e.windowState === e.STATE_FULLSCREEN;
	return Object.freeze({ maximized: t });
};
function zl({ boundary: e, onError: t, window: n }) {
	if (e.assertOwnsWindow(n), !Al(n) || typeof t != "function") throw Ll(e, "FENNEVIA_FIREFOX_WINDOW_CONTROLS_OPTIONS_INVALID", "firefox-window-controls-create", "window");
	let r = n, i = !1, a = new Set(), o, s = () => {
		if (i || !r) throw Ll(e, "FENNEVIA_FIREFOX_WINDOW_CONTROLS_DISPOSED", "firefox-window-controls-access", "window");
		return r;
	}, c = () => {
		let t = Fl(s()), n = t.find((e) => !e.snapshot.available);
		if (n) throw Ll(e, "FENNEVIA_FIREFOX_WINDOW_CONTROLS_CAPABILITY_MISSING", "firefox-window-controls-capability", n.snapshot.symbol, n.cause);
		return Object.freeze(t.map((e) => e.snapshot));
	}, l = () => {
		let n;
		try {
			n = Rl(s());
		} catch (e) {
			t(e);
			return;
		}
		for (let r of Array.from(a)) try {
			r(n);
		} catch (n) {
			t(Ll(e, "FENNEVIA_FIREFOX_WINDOW_CONTROLS_SUBSCRIBER_FAILED", "firefox-window-controls-notify", "windowControls.subscribe", n));
		}
	}, u = (t) => {
		if (!kl(t)) throw Ll(e, "FENNEVIA_FIREFOX_WINDOW_CONTROLS_ACTION_INVALID", "firefox-window-controls-action", "windowControls.action");
		c();
		let n = s();
		try {
			if (t === "minimize") return Reflect.apply(n.minimize, n, []), !0;
			if (t === "toggle-maximize") return Rl(n).maximized ? Reflect.apply(n.restore, n, []) : Reflect.apply(n.maximize, n, []), !0;
			let r = Ml(n, "cmd_closeWindow");
			if (!Al(r) || !jl(r.doCommand)) throw Ll(e, "FENNEVIA_FIREFOX_WINDOW_CONTROLS_CAPABILITY_MISSING", "firefox-window-controls-action", "document.cmd_closeWindow.doCommand");
			return Reflect.apply(r.doCommand, r, []), !0;
		} catch (n) {
			throw n instanceof g ? n : Ll(e, "FENNEVIA_FIREFOX_WINDOW_CONTROLS_ACTION_FAILED", "firefox-window-controls-action", t === "close" ? "document.cmd_closeWindow.doCommand" : `window.${t}`, n);
		}
	};
	try {
		o = x({
			listener() {
				l();
			},
			target: n,
			type: "sizemodechange"
		});
	} catch (t) {
		throw Ll(e, "FENNEVIA_FIREFOX_WINDOW_CONTROLS_SUBSCRIBE_FAILED", "firefox-window-controls-subscribe", "window.addEventListener", t);
	}
	let d = Object.freeze({
		invoke: u,
		snapshot() {
			return Rl(s());
		},
		subscribe(t) {
			if (typeof t != "function") throw Ll(e, "FENNEVIA_FIREFOX_WINDOW_CONTROLS_LISTENER_INVALID", "firefox-window-controls-subscribe", "windowControls.subscribe");
			return s(), a.add(t), () => a.delete(t);
		}
	});
	return Object.freeze({
		assertRequiredCapabilities: c,
		dispose() {
			return !i && (i = !0, r = null, a.clear(), o?.(), o = void 0, !0);
		},
		snapshot() {
			return Object.freeze({ disposed: i });
		},
		windowControls: d
	});
}
export { g as FirefoxBridgeError, vn as copyCustomizeLayout, gn as copyCustomizeLayoutEntry, L as createFirefoxBookmarksBridge, T as createFirefoxBridgeBoundary, Ge as createFirefoxBrowserToolsBridge, Rn as createFirefoxDownloadsBridge, Mr as createFirefoxLocalExtensionsRuntime, fr as createFirefoxLocaleBridge, _i as createFirefoxNavigationBridge, Qi as createFirefoxTabDragCoordinator, ea as createFirefoxTabsBridge, yc as createFirefoxToolbarWidgetsBridge, Gc as createFirefoxUrlbarCoverageBridge, El as createFirefoxUrlbarSuggestionsBridge, zl as createFirefoxWindowControlsBridge, b as createIdempotentDisposer, S as createOpaqueHandleRegistry, Jn as createStaticLocaleBridge, dn as customizeLayoutBounds, ln as customizeSpecialKinds, Bn as defaultFenneviaLocale, dr as getShellChromeHostLabel, mn as isCustomizeSpecialKind, hn as isCustomizeWidgetId, _ as isFirefoxBridgeError, yn as parseCustomizeLayout, Tn as parseCustomizePanels, bn as parseCustomizeStyle, En as serializeCustomizePanels, xn as serializeCustomizeStyle, $n as shellChromeHostNames, x as subscribeFirefoxEvent, v as toFirefoxBridgeDiagnostic };
