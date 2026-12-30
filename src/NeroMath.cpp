// NeroMath 0.5.1; GPL-3.0-or-later
#define WIN32_LEAN_AND_MEAN
#define NOMINMAX
#include <windows.h>
#include <shlobj.h>
#include <commdlg.h>
#include <fstream>
#include <memory>
#include <new>
#include <algorithm>
#include <cmath>
#include <wrl.h>
#include <string>
#include <filesystem>
#include <WebView2.h>
#include "PluginInterface.h"
#include "Docking.h"
using Microsoft::WRL::ComPtr;
using Microsoft::WRL::Callback;
static NppData npp{};
static HINSTANCE module;
static HWND panel=nullptr, label=nullptr;
static bool closing=false, initializing=false, coInit=false;
static ComPtr<ICoreWebView2Controller> controller;
static ComPtr<ICoreWebView2> web;
static FuncItem commands[2]{};
static ShortcutKey hotkey{true,true,false,'M'};
static tTbData dock{};
static bool allowed(LPCWSTR uri){return uri && std::wstring(uri).rfind(L"https://neromath.local/",0)==0;}
static void error(const wchar_t* s){if(label){SetWindowTextW(label,s);ShowWindow(label,SW_SHOW);}}
static void resize(){if(!panel)return;RECT r{};GetClientRect(panel,&r);if(controller)controller->put_Bounds(r);if(label)MoveWindow(label,12,12,r.right>24?r.right-24:100,100,TRUE);}
static void reply(const wchar_t* s){if(web)web->PostWebMessageAsString(s);}
static std::wstring chooseFile(const wchar_t* defaultName,const wchar_t* filter,const wchar_t* ext) {
  wchar_t file[MAX_PATH]{};wcscpy_s(file,defaultName);OPENFILENAMEW ofn{};
  ofn.lStructSize=sizeof(ofn);ofn.hwndOwner=npp._nppHandle;ofn.lpstrFilter=filter;ofn.lpstrFile=file;ofn.nMaxFile=MAX_PATH;ofn.lpstrDefExt=ext;ofn.Flags=OFN_OVERWRITEPROMPT|OFN_NOCHANGEDIR|OFN_PATHMUSTEXIST;
  return GetSaveFileNameW(&ofn)?std::wstring(file):L"";
}
static void saveProject(const std::wstring& text){
  auto path=chooseFile(L"compito.nmath",L"NeroMath (*.nmath)\0*.nmath\0",L"nmath");if(path.empty()){reply(L"error|Salvataggio annullato.");return;}
  int size=WideCharToMultiByte(CP_UTF8,WC_ERR_INVALID_CHARS,text.data(),(int)text.size(),nullptr,0,nullptr,nullptr);
  if(size<=0){reply(L"error|Foglio non valido.");return;}
  std::string bytes(size,'\0');WideCharToMultiByte(CP_UTF8,WC_ERR_INVALID_CHARS,text.data(),(int)text.size(),bytes.data(),size,nullptr,nullptr);
  std::ofstream out(std::filesystem::path(path),std::ios::binary|std::ios::trunc);out.write(bytes.data(),bytes.size());out.close();reply(out?L"ok|Foglio modificabile salvato.":L"error|Salvataggio non riuscito.");
}
static void openProject(){
  wchar_t file[MAX_PATH]{};OPENFILENAMEW ofn{};ofn.lStructSize=sizeof(ofn);ofn.hwndOwner=npp._nppHandle;ofn.lpstrFilter=L"NeroMath (*.nmath)\0*.nmath\0";ofn.lpstrFile=file;ofn.nMaxFile=MAX_PATH;ofn.Flags=OFN_FILEMUSTEXIST|OFN_NOCHANGEDIR|OFN_PATHMUSTEXIST;
  if(!GetOpenFileNameW(&ofn)){reply(L"error|Apertura annullata.");return;}
  std::error_code ec;auto size=std::filesystem::file_size(file,ec);if(ec||size==0||size>1048576){reply(L"error|File non valido o troppo grande.");return;}
  std::ifstream input(std::filesystem::path(file),std::ios::binary);std::string bytes((size_t)size,'\0');input.read(bytes.data(),bytes.size());if(!input){reply(L"error|Lettura non riuscita.");return;}
  int len=MultiByteToWideChar(CP_UTF8,MB_ERR_INVALID_CHARS,bytes.data(),(int)bytes.size(),nullptr,0);if(len<=0){reply(L"error|File non UTF-8.");return;}
  std::wstring value(len,L'\0');MultiByteToWideChar(CP_UTF8,MB_ERR_INVALID_CHARS,bytes.data(),(int)bytes.size(),value.data(),len);auto msg=L"load|"+value;reply(msg.c_str());
}
static void saveMarkdown(const std::wstring& text){
  auto path=chooseFile(L"compito.md",L"Markdown (*.md)\0*.md\0Tutti i file\0*.*\0",L"md");if(path.empty()){reply(L"error|Salvataggio annullato.");return;}
  int size=WideCharToMultiByte(CP_UTF8,WC_ERR_INVALID_CHARS,text.data(),(int)text.size(),nullptr,0,nullptr,nullptr);
  if(size<=0){reply(L"error|Il foglio è vuoto o non valido.");return;}
  std::string bytes(size,'\0');WideCharToMultiByte(CP_UTF8,WC_ERR_INVALID_CHARS,text.data(),(int)text.size(),bytes.data(),size,nullptr,nullptr);
  std::ofstream out(std::filesystem::path(path),std::ios::binary|std::ios::trunc);out.write(bytes.data(),bytes.size());out.close();reply(out?L"ok|Foglio Markdown salvato.":L"error|Salvataggio non riuscito.");
}
static ComPtr<ICoreWebView2PrintSettings> a4settings(ICoreWebView2* w){
 ComPtr<ICoreWebView2PrintSettings> s;ComPtr<ICoreWebView2_2> v;ComPtr<ICoreWebView2Environment> env;ComPtr<ICoreWebView2Environment6> e;
 if(w&&SUCCEEDED(w->QueryInterface(IID_PPV_ARGS(&v)))&&SUCCEEDED(v->get_Environment(env.GetAddressOf()))&&SUCCEEDED(env.As(&e))&&SUCCEEDED(e->CreatePrintSettings(s.GetAddressOf()))){
  s->put_PageWidth(210.0/25.4);s->put_PageHeight(297.0/25.4);s->put_MarginTop(18.0/25.4);s->put_MarginBottom(18.0/25.4);s->put_MarginLeft(18.0/25.4);s->put_MarginRight(18.0/25.4);s->put_ShouldPrintHeaderAndFooter(FALSE);s->put_ShouldPrintBackgrounds(FALSE);
 }return s;
}
static void savePdf(){
  ComPtr<ICoreWebView2_7> printer;if(!web||FAILED(web.As(&printer))){reply(L"error|Esportazione PDF non supportata dal runtime.");return;}
  auto path=chooseFile(L"compito.pdf",L"PDF (*.pdf)\0*.pdf\0",L"pdf");if(path.empty()){reply(L"error|Esportazione annullata.");return;}
  auto settings=a4settings(web.Get());HRESULT hr=printer->PrintToPdf(path.c_str(),settings.Get(),Callback<ICoreWebView2PrintToPdfCompletedHandler>(
    [](HRESULT h,BOOL ok)->HRESULT{if(!closing)reply(SUCCEEDED(h)&&ok?L"ok|PDF esportato.":L"error|Esportazione PDF non riuscita.");return S_OK;}).Get());
  if(FAILED(hr))reply(L"error|Impossibile avviare la stampa PDF.");
}
static void reportTheme(){
 int view=0;SendMessageW(npp._nppHandle,NPPM_GETCURRENTSCINTILLA,0,(LPARAM)&view);HWND sci=view==1?npp._scintillaSecondHandle:npp._scintillaMainHandle;
 auto bg=(COLORREF)SendMessageW(sci,SCI_STYLEGETBACK,STYLE_DEFAULT,0),fg=(COLORREF)SendMessageW(sci,SCI_STYLEGETFORE,STYLE_DEFAULT,0);
 wchar_t out[64]{};swprintf_s(out,L"theme|#%02X%02X%02X|#%02X%02X%02X",GetRValue(bg),GetGValue(bg),GetBValue(bg),GetRValue(fg),GetGValue(fg),GetBValue(fg));reply(out);
}
// Notepad++ 8.8.5 specific opt-in layout enhancement. Guarded by exact API version and window geometry.
struct DockSearch { HWND manager=nullptr,splitter=nullptr;RECT panelRect{};int best=81; };
static BOOL CALLBACK findDock(HWND h,LPARAM data){
 auto* f=(DockSearch*)data;wchar_t klass[64]{};GetClassNameW(h,klass,64);
 if(wcscmp(klass,L"dockingManager")==0)f->manager=h;
 if(wcscmp(klass,L"nsdockspliter")==0&&IsWindowVisible(h)){
  RECT r{};GetWindowRect(h,&r);int gap=f->panelRect.top-r.bottom;
  int overlap=std::min(r.right,f->panelRect.right)-std::max(r.left,f->panelRect.left);
  if(gap>=0&&gap<f->best&&overlap>(f->panelRect.right-f->panelRect.left)/2){f->best=gap;f->splitter=h;}
 }return TRUE;
}
static bool expandDock(){
 if(!panel||!IsWindow(panel)||GetAncestor(panel,GA_ROOT)!=npp._nppHandle)return false;
 auto v=SendMessageW(npp._nppHandle,NPPM_GETNPPVERSION,FALSE,0);
 if(HIWORD(v)!=8||LOWORD(v)!=85)return false;
 RECT main{};GetWindowRect(npp._nppHandle,&main);DockSearch f;GetWindowRect(panel,&f.panelRect);
 if(f.panelRect.bottom<main.bottom-100)return false;
 EnumChildWindows(npp._nppHandle,findDock,(LPARAM)&f);
 if(!f.manager||!f.splitter)return false;
 int height=main.bottom-main.top,old=f.panelRect.bottom-f.panelRect.top;
 int desired=(int)(height*0.69);desired=std::min(desired,height-170);
 if(desired<old+40)return true;
 int offset=std::min(desired-old,height-170-old);
 if(offset<=0)return false;
 // 0x500B = DMM_MOVE_SPLITTER in the audited v8.8.5 dockingResource.h.
 SendMessageW(f.manager,0x500B,(WPARAM)offset,(LPARAM)f.splitter);return true;
}
static void insert(const std::wstring& msg){
  auto p=msg.find(L'|');if(p==std::wstring::npos||p+1>=msg.size()||msg.size()>1048576){reply(L"error|Formula non valida.");return;}
  auto kind=msg.substr(0,p), text=msg.substr(p+1);
  if(kind==L"theme"){reportTheme();return;} if(kind==L"expand"){reply(expandDock()?L"ok|Foglio espanso.":L"error|Trascina verso l'alto il divisore del pannello.");return;} if(kind==L"saveproject"){saveProject(text);return;} if(kind==L"loadproject"){openProject();return;} if(kind==L"save"){saveMarkdown(text);return;} if(kind==L"pdf"){savePdf();return;} if(kind==L"sheet")text=L"\r\n"+text+L"\r\n"; else if(kind==L"block")text=L"\r\n$$\r\n"+text+L"\r\n$$\r\n";
  else if(kind==L"inline")text=L"$"+text+L"$";
  else if(kind!=L"raw"){reply(L"error|Formato non supportato.");return;}
  int view=0;SendMessageW(npp._nppHandle,NPPM_GETCURRENTSCINTILLA,0,(LPARAM)&view);
  HWND sci=view==1?npp._scintillaSecondHandle:npp._scintillaMainHandle;
  if(!sci||SendMessageW(sci,SCI_GETREADONLY,0,0)){reply(L"error|Documento non modificabile.");return;}
  int cp=(int)SendMessageW(sci,SCI_GETCODEPAGE,0,0);if(cp<=0)cp=CP_ACP;
  int size=WideCharToMultiByte(cp,0,text.c_str(),-1,nullptr,0,nullptr,nullptr);
  if(size<=0){reply(L"error|Codifica non supportata.");return;}
  std::string bytes(size,'\0');WideCharToMultiByte(cp,0,text.c_str(),-1,bytes.data(),size,nullptr,nullptr);
  SendMessageW(sci,SCI_BEGINUNDOACTION,0,0);SendMessageW(sci,SCI_REPLACESEL,0,(LPARAM)bytes.c_str());SendMessageW(sci,SCI_ENDUNDOACTION,0,0);
  reply(L"ok|Inserito nel documento. Ctrl+Z per annullare.");
}
static void openBrowser(){
  if(closing||initializing||controller)return;initializing=true;
  HRESULT ci=CoInitializeEx(nullptr,COINIT_APARTMENTTHREADED);if(SUCCEEDED(ci))coInit=true;
  wchar_t file[MAX_PATH]{};GetModuleFileNameW(module,file,MAX_PATH);
  auto assets=std::filesystem::path(file).parent_path()/L"assets";
  PWSTR local=nullptr;if(FAILED(SHGetKnownFolderPath(FOLDERID_LocalAppData,0,nullptr,&local))){initializing=false;error(L"Cartella locale non trovata.");return;}
  auto cache=std::filesystem::path(local)/L"NeroMath"/L"WebView2";CoTaskMemFree(local);
  std::error_code ec;std::filesystem::create_directories(cache,ec);
  if(!std::filesystem::exists(assets/L"index.html")){initializing=false;error(L"assets/index.html mancante.");return;}
  HRESULT started=CreateCoreWebView2EnvironmentWithOptions(nullptr,cache.c_str(),nullptr,
    Callback<ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler>([assets](HRESULT hr,ICoreWebView2Environment* env)->HRESULT{
      if(closing||!panel)return S_OK;
      if(FAILED(hr)||!env){initializing=false;error(L"WebView2 non disponibile.");return S_OK;}
      HRESULT h=env->CreateCoreWebView2Controller(panel,Callback<ICoreWebView2CreateCoreWebView2ControllerCompletedHandler>([assets](HRESULT hr,ICoreWebView2Controller* ctrl)->HRESULT{
        initializing=false;if(closing||!panel){if(ctrl)ctrl->Close();return S_OK;}
        if(FAILED(hr)||!ctrl){error(L"Impossibile aprire WebView2.");return S_OK;}
        controller=ctrl;controller->get_CoreWebView2(web.GetAddressOf());if(!web){error(L"WebView2 non inizializzato.");return S_OK;}
        ComPtr<ICoreWebView2_3> mapped;
        if(FAILED(web.As(&mapped))||FAILED(mapped->SetVirtualHostNameToFolderMapping(L"neromath.local",assets.c_str(),COREWEBVIEW2_HOST_RESOURCE_ACCESS_KIND_DENY_CORS))){error(L"Risorse offline non disponibili.");return S_OK;}
        ComPtr<ICoreWebView2Settings> settings;if(SUCCEEDED(web->get_Settings(settings.GetAddressOf()))){settings->put_AreHostObjectsAllowed(FALSE);settings->put_IsWebMessageEnabled(TRUE);settings->put_AreDefaultContextMenusEnabled(FALSE);settings->put_AreDevToolsEnabled(FALSE);}
        EventRegistrationToken t{};
        web->add_NavigationStarting(Callback<ICoreWebView2NavigationStartingEventHandler>([](ICoreWebView2*,ICoreWebView2NavigationStartingEventArgs* a)->HRESULT{LPWSTR uri=nullptr;if(SUCCEEDED(a->get_Uri(&uri))&&!allowed(uri))a->put_Cancel(TRUE);CoTaskMemFree(uri);return S_OK;}).Get(),&t);
        web->add_NewWindowRequested(Callback<ICoreWebView2NewWindowRequestedEventHandler>([](ICoreWebView2*,ICoreWebView2NewWindowRequestedEventArgs* a)->HRESULT{a->put_Handled(TRUE);return S_OK;}).Get(),&t);
        web->add_WebMessageReceived(Callback<ICoreWebView2WebMessageReceivedEventHandler>([](ICoreWebView2*,ICoreWebView2WebMessageReceivedEventArgs* a)->HRESULT{LPWSTR uri=nullptr,text=nullptr;if(!closing&&SUCCEEDED(a->get_Source(&uri))&&allowed(uri)&&SUCCEEDED(a->TryGetWebMessageAsString(&text))&&text){auto* copy=new(std::nothrow) std::wstring(text);if(copy&&!PostMessageW(panel,WM_APP+42,0,(LPARAM)copy))delete copy;}CoTaskMemFree(uri);CoTaskMemFree(text);return S_OK;}).Get(),&t);
        if(label)ShowWindow(label,SW_HIDE);resize();controller->put_IsVisible(TRUE);web->Navigate(L"https://neromath.local/index.html");return S_OK;
      }).Get());if(FAILED(h)){initializing=false;error(L"Errore avvio WebView2.");}return S_OK;
    }).Get());
  if(FAILED(started)){initializing=false;error(L"Runtime WebView2 non disponibile.");}
}
static INT_PTR CALLBACK dlg(HWND w,UINT msg,WPARAM,LPARAM lp){
  if(msg==WM_APP+42){std::unique_ptr<std::wstring> value((std::wstring*)lp);if(value&&!closing)insert(*value);return TRUE;}
  if(msg==WM_INITDIALOG){label=CreateWindowW(L"STATIC",L"NeroMath - inizializzazione dell'editor offline...",WS_CHILD|WS_VISIBLE|SS_LEFT,12,12,600,50,w,nullptr,module,nullptr);return TRUE;}
  if(msg==WM_SIZE){resize();return TRUE;}
  if(msg==WM_CLOSE){SendMessageW(npp._nppHandle,NPPM_DMMHIDE,0,(LPARAM)w);return TRUE;}
  return FALSE;
}
static void openPanel(){
  if(closing)return;
  if(!panel){panel=CreateDialogParamW(module,MAKEINTRESOURCEW(101),npp._nppHandle,dlg,0);
    if(!panel){MessageBoxW(npp._nppHandle,L"Impossibile creare il pannello.",L"NeroMath",MB_ICONERROR);return;}
    dock.hClient=panel;dock.pszName=L"NeroMath | Editor visuale";dock.dlgID=0;dock.uMask=DWS_DF_CONT_BOTTOM|DWS_USEOWNDARKMODE;dock.pszModuleName=L"NeroMath.dll";
    SendMessageW(npp._nppHandle,NPPM_DMMREGASDCKDLG,0,(LPARAM)&dock);
  }
  SendMessageW(npp._nppHandle,NPPM_DMMSHOW,0,(LPARAM)panel);expandDock();openBrowser();resize();
}
static void about(){MessageBoxW(npp._nppHandle,L"NeroMath 0.5.1\nEditor matematico visuale offline (MathLive).\nCtrl+Alt+M - Apri pannello.",L"NeroMath",MB_OK);}
extern "C" BOOL WINAPI DllMain(HINSTANCE h,DWORD reason,LPVOID){if(reason==DLL_PROCESS_ATTACH){module=h;DisableThreadLibraryCalls(h);}return TRUE;}
extern "C" __declspec(dllexport) void setInfo(NppData data){npp=data;wcscpy_s(commands[0]._itemName,L"Apri editor matematico");commands[0]._pFunc=openPanel;commands[0]._pShKey=&hotkey;wcscpy_s(commands[1]._itemName,L"Informazioni NeroMath");commands[1]._pFunc=about;}
extern "C" __declspec(dllexport) const wchar_t* getName(){return L"NeroMath";}
extern "C" __declspec(dllexport) FuncItem* getFuncsArray(int* count){*count=2;return commands;}
extern "C" __declspec(dllexport) void beNotified(SCNotification* e){if(e&&e->nmhdr.code==NPPN_SHUTDOWN){closing=true;if(controller)controller->Close();web.Reset();controller.Reset();if(coInit)CoUninitialize();}}
extern "C" __declspec(dllexport) LRESULT messageProc(UINT,WPARAM,LPARAM){return TRUE;}
extern "C" __declspec(dllexport) BOOL isUnicode(){return TRUE;}






