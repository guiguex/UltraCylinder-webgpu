"use strict";
const { h, render } = preact;
const { useEffect, useState } = preactHooks;
function InstallBadge() {
    const [promptEvt, setPromptEvt] = useState(null);
    const [offline, setOffline] = useState(!navigator.onLine);
    useEffect(() => {
        const onBIP = (e) => { e.preventDefault(); setPromptEvt(e); };
        const onOn = () => setOffline(false);
        const onOff = () => setOffline(true);
        const onInstalled = () => setPromptEvt(null);
        window.addEventListener("beforeinstallprompt", onBIP);
        window.addEventListener("online", onOn);
        window.addEventListener("offline", onOff);
        window.removeEventListener("appinstalled", onInstalled);
        return () => {
            window.removeEventListener("beforeinstallprompt", onBIP);
            window.removeEventListener("online", onOn);
            window.removeEventListener("offline", onOff);
            window.removeEventListener("appinstalled", onInstalled);
        };
    }, []);
    const install = async () => { if (!promptEvt)
        return; promptEvt.prompt(); await promptEvt.userChoice; setPromptEvt(null); };
    return h("div", {}, offline ? h("span", { class: "pill", title: "Vous êtes hors ligne" }, "Hors ligne") : null, promptEvt ? h("button", { class: "btn", onClick: install }, "Installer") : null);
}
const mount = document.getElementById("topbar-actions");
if (mount)
    render(h(InstallBadge, {}), mount);
