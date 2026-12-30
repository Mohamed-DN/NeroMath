#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <wrl.h>
#include <WebView2.h>
#include <filesystem>
#include <iostream>
using Microsoft::WRL::ComPtr;
using Microsoft::WRL::Callback;
static ComPtr<ICoreWebView2Controller> controller;
static ComPtr<ICoreWebView2> web;
static HWND window;
static std::wstring target;
static bool done=false;
static int answer=1;
static LRESULT CALLBACK wnd(HWND h,UINT m,WPARAM w,LPARAM l){
 if(m==WM_APP+10){ComPtr<ICoreWebView2_7> printer;if(FAILED(web.As(&printer))){std::cerr<<"PrintToPdf unsupported\n";PostQuitMessage(1);return 0;}
  ComPtr<ICoreWebView2PrintSettings> s;ComPtr<ICoreWebView2_2> v;ComPtr<ICoreWebView2Environment> env;ComPtr<ICoreWebView2Environment6> e;
 if(SUCCEEDED(web.As(&v))&&SUCCEEDED(v->get_Environment(env.GetAddressOf()))&&SUCCEEDED(env.As(&e))&&SUCCEEDED(e->CreatePrintSettings(s.GetAddressOf()))){
 s->put_PageWidth(210.0/25.4);s->put_PageHeight(297.0/25.4);s->put_MarginTop(18.0/25.4);s->put_MarginBottom(18.0/25.4);s->put_MarginLeft(18.0/25.4);s->put_MarginRight(18.0/25.4);s->put_ShouldPrintHeaderAndFooter(FALSE);s->put_ShouldPrintBackgrounds(FALSE);}
 HRESULT hr=printer->PrintToPdf(target.c_str(),s.Get(),Callback<ICoreWebView2PrintToPdfCompletedHandler>([](HRESULT h,BOOL ok)->HRESULT{std::cout<<"Native PrintToPdf HRESULT="<<std::hex<<h<<" success="<<ok<<"\n";answer=SUCCEEDED(h)&&ok?0:1;done=true;PostQuitMessage(answer);return S_OK;}).Get());
  if(FAILED(hr)){std::cerr<<"Print call failed: "<<std::hex<<hr<<"\n";PostQuitMessage(1);}return 0;
 }if(m==WM_TIMER){std::cerr<<"Native print timed out\n";PostQuitMessage(1);return 0;}return DefWindowProcW(h,m,w,l);
}
int wmain(int argc,wchar_t**argv){
 if(argc<3)return 2;auto assets=std::filesystem::absolute(argv[1]);target=std::filesystem::absolute(argv[2]).wstring();
 CoInitializeEx(nullptr,COINIT_APARTMENTTHREADED);
 WNDCLASSW cls{};cls.lpfnWndProc=wnd;cls.hInstance=GetModuleHandleW(nullptr);cls.lpszClassName=L"NeroMathNativeTest";RegisterClassW(&cls);
 window=CreateWindowExW(0,cls.lpszClassName,L"NeroMath Native QA",WS_OVERLAPPEDWINDOW,0,0,1200,900,nullptr,nullptr,cls.hInstance,nullptr);
 SetTimer(window,1,30000,nullptr);
 auto cache=std::filesystem::absolute(L"qa\\native-cache");
 HRESULT hr=CreateCoreWebView2EnvironmentWithOptions(nullptr,cache.c_str(),nullptr,Callback<ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler>([assets](HRESULT h,ICoreWebView2Environment* env)->HRESULT{
  if(FAILED(h)||!env){PostQuitMessage(1);return S_OK;}
  env->CreateCoreWebView2Controller(window,Callback<ICoreWebView2CreateCoreWebView2ControllerCompletedHandler>([assets](HRESULT h,ICoreWebView2Controller* ctrl)->HRESULT{
   if(FAILED(h)||!ctrl){PostQuitMessage(1);return S_OK;}
   controller=ctrl;controller->get_CoreWebView2(web.GetAddressOf());RECT r{0,0,1100,800};controller->put_Bounds(r);controller->put_IsVisible(TRUE);
   ComPtr<ICoreWebView2_3> mapped;if(FAILED(web.As(&mapped))||FAILED(mapped->SetVirtualHostNameToFolderMapping(L"neromath.local",assets.c_str(),COREWEBVIEW2_HOST_RESOURCE_ACCESS_KIND_DENY_CORS))){PostQuitMessage(1);return S_OK;}
   EventRegistrationToken t{};
   web->add_WebMessageReceived(Callback<ICoreWebView2WebMessageReceivedEventHandler>([](ICoreWebView2*,ICoreWebView2WebMessageReceivedEventArgs* a)->HRESULT{LPWSTR msg=nullptr;a->TryGetWebMessageAsString(&msg);if(msg&&std::wstring(msg)==L"qa-ready")PostMessageW(window,WM_APP+10,0,0);CoTaskMemFree(msg);return S_OK;}).Get(),&t);
   web->add_NavigationCompleted(Callback<ICoreWebView2NavigationCompletedEventHandler>([](ICoreWebView2* w,ICoreWebView2NavigationCompletedEventArgs*)->HRESULT{
    return w->ExecuteScript(LR"JS(customElements.whenDefined("math-field").then(async()=>{loadProject(JSON.stringify({version:1,title:"Verifica PDF nativo",rows:[{kind:"mixed",pieces:[{kind:"text",value:"Il risultato è "},{kind:"math",value:"\\frac{3}{4}"},{kind:"text",value:" quindi è positivo."}]},{kind:"math",value:"\\lim_{x\\to 0}\\frac{\\sin x}{x}=1"}]}));await document.fonts.ready;window.chrome.webview.postMessage("qa-ready");}))JS",nullptr);
   }).Get(),&t);
   web->Navigate(L"https://neromath.local/index.html");return S_OK;
  }).Get());return S_OK;
 }).Get());
 if(FAILED(hr))return 1;MSG m;while(GetMessageW(&m,nullptr,0,0)>0){TranslateMessage(&m);DispatchMessageW(&m);}if(controller)controller->Close();web.Reset();controller.Reset();DestroyWindow(window);CoUninitialize();return done?answer:1;
}

