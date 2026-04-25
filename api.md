# 聚合图床 API 文档

## 可进行的操作列表

1. **上传图片** - 支持文件、URL、Base64、二维码生成等多种上传方式
2. **删除图片** - 批量删除图片（最多1000张）
3. **获取相册列表** - 查看所有相册
4. **设置图片相册** - 批量修改图片所属相册（最多1000张，最多10个相册）
5. **获取图片列表** - 分页查询图片，支持按日期、相册、文件名筛选
6. **图片处理** - 对图片进行缩放、裁剪等操作

---

## API 接口详情

### 1. 上传接口

**接口地址：** `https://api.superbed.cn/upload`  
**请求方法：** POST

#### 验证方式
- **token验证**：直接传递token参数
- **临时验证**：通过id、ts、sign参数验证（避免暴露token）
  - `id`: 用户ID（整数）
  - `ts`: 当前时间戳（整数，临时验证参数会在时间戳过期10分钟后失效）
  - `sign`: 签名验证，计算方式为 `md5($id-$token-$ts)`

#### 请求参数

| 参数名 | 类型 | 必选 | 说明 |
|--------|------|------|------|
| token | string | 可选 | 您的token，用于后台上传验证 |
| id, ts, sign | - | 可选 | 用于前端上传时临时验证 |
| src | string | 可选 | 通过URL上传图片 |
| file | file | 可选 | 通过表单文件上传 |
| base64 | string | 可选 | Base64编码的图片数据 |
| qrcode | string | 可选 | 传递URL或文本自动生成二维码图片 |
| categories | string | 可选 | 相册名，多个相册使用英文逗号分隔 |
| filename | string | 可选 | 指定上传的文件名 |
| watermark | boolean | 可选 | true开启水印，false关闭水印 |
| compress | boolean | 可选 | true开启压缩，false关闭压缩 |
| webp | boolean | 可选 | true强制转为webp，false强制关闭webp |

#### 返回格式

**成功返回：**
```json
{
  "err": 0,
  "url": "图片链接地址"
}
```

**错误返回：**
```json
{
  "err": 1,
  "msg": "错误信息"
}
```

#### 示例代码

**Bash 示例：**
```bash
# 通过链接上传
curl -d 'src=https://ww1.sinaimg.cn/large/005YhI8igy1fv09liyz9nj30qo0hsn0e' https://api.superbed.cn/upload?token=123456789

# 通过文件上传
curl -F 'file=@demo.jpg' https://api.superbed.cn/upload?token=123456789
```

**Python 示例：**
```python
import requests

url = "https://api.superbed.cn/upload"

# 通过链接上传
resp = requests.post(url, data={"token": "123456789", "src": "https://ww1.sinaimg.cn/large/005YhI8igy1fv09liyz9nj30qo0hsn0e"})

# 通过文件上传
resp = requests.post(url, data={"token": "123456789"}, files={"file": open("demo.jpg", "rb")})

print(resp.json())
```

**PHP 示例：**
```php
function submit($file_path){
    $url = 'https://api.superbed.cn/upload';
    $post = array('token' => '123456789');

    // 通过链接上传
    // $post['src'] = 'https://ww1.sinaimg.cn/large/005YhI8igy1fv09liyz9nj30qo0hsn0e';
    
    // 通过文件上传
    if (class_exists('CURLFile')) {
        $post['file'] = new \CURLFile(realpath($file_path));
    } else {
        $post['file'] = '@' . realpath($file_path);
    }

    $curl = curl_init();
    curl_setopt($curl, CURLOPT_URL, $url);
    curl_setopt($curl, CURLOPT_TIMEOUT, 30);
    curl_setopt($curl, CURLOPT_POST, true);
    curl_setopt($curl, CURLOPT_POSTFIELDS, $post);
    curl_setopt($curl, CURLOPT_RETURNTRANSFER, true);
    $html = curl_exec($curl);
    curl_close($curl);
    return $html;
}

print submit('demo.jpg');
```

---

### 2. 删除接口

**接口地址：** `https://api.superbed.cn/delete`  
**请求方法：** POST  
**说明：** 每次最多删除1000张图片

#### 请求参数

| 参数名 | 类型 | 必选 | 说明 |
|--------|------|------|------|
| token | string | 必选 | 您的token |
| urls | string/array | 可选 | 图片URL，可使用英文逗号分隔或JSON数组 |
| ids | string/array | 可选 | 图片ID，可使用英文逗号分隔或JSON数组 |

#### 返回格式

**成功返回：**
```json
{
  "err": 0
}
```

**错误返回：**
```json
{
  "err": 1,
  "msg": "错误信息"
}
```

#### 示例代码

**Bash 示例：**
```bash
# 使用urlencode格式
curl -d 'token=123456&ids=5b7153f79dc6d696149d96cb' https://api.superbed.cn/delete

# 使用json格式
curl -H 'Content-Type: application/json' -d '{"token": "123456", "urls": ["https://pic1.imgdb.cn/item/6763e94bd0e0a243d4e68043.jpg"]}' https://api.superbed.cn/delete
```

---

### 3. 相册管理接口

**接口地址：** `https://api.superbed.cn/categories`

#### 3.1 获取相册列表

**请求方法：** GET

**请求参数：**

| 参数名 | 类型 | 必选 | 说明 |
|--------|------|------|------|
| token | string | 必选 | 您的token |

**返回格式：**

**成功返回：**
```json
{
  "err": 0,
  "categories": ["相册1", "相册2", ...]
}
```

**错误返回：**
```json
{
  "err": 1,
  "msg": "错误信息"
}
```

#### 3.2 设置图片相册

**请求方法：** POST  
**说明：** 每次最多修改1000张，最多设置10个相册

**请求参数：**

| 参数名 | 类型 | 必选 | 说明 |
|--------|------|------|------|
| token | string | 必选 | 您的token |
| urls | string/array | 可选 | 图片URL，可使用英文逗号分隔或JSON数组 |
| ids | string/array | 可选 | 图片ID，可使用英文逗号分隔或JSON数组 |
| categories | string/array | 必选 | 相册名，可使用英文逗号分隔或JSON数组 |

**返回格式：**

**成功返回：**
```json
{
  "err": 0
}
```

**错误返回：**
```json
{
  "err": 1,
  "msg": "错误信息"
}
```

#### 示例代码

**Bash 示例：**
```bash
# 使用urlencode格式
curl -d 'token=123456&ids=5b7153f79dc6d696149d96cb&categories=测试相册' https://api.superbed.cn/categories

# 使用json格式
curl -H 'Content-Type: application/json' -d '{"token": "123456", "ids": ["5b7153f79dc6d696149d96cb"], "categories": ["测试相册"]}' https://api.superbed.cn/categories
```

---

### 4. 图片列表接口

**接口地址：** `https://api.superbed.cn/timeline`  
**请求方法：** GET

#### 请求参数

| 参数名 | 类型 | 必选 | 说明 |
|--------|------|------|------|
| token | string | 必选 | 您的token |
| f | string | 必选 | 固定值json，表示使用json格式 |
| startdate | string | 可选 | 开始日期，格式如2023-05-06 |
| enddate | string | 可选 | 结束日期，格式如2023-05-06 |
| categories | string | 可选 | 相册名 |
| filename | string | 可选 | 文件名 |
| sexy | string | 可选 | 取值为on时返回检测到色情的图片列表 |
| page | integer | 可选 | 页码，默认为1 |
| size | integer | 可选 | 每页数量，默认为50 |

#### 返回格式

**返回类型：** JSON

**返回字段说明：**
- 具体返回格式文档中未详细说明，建议实际调用查看

---

### 5. 图片处理接口

**接口地址：** `https://pic1.imgdb.cn/item/:id`  
**请求方法：** GET  
**说明：** 每张图片上传后都会获取分配一个唯一链接，访问时可对图片进行裁剪、缩放等操作

#### 请求参数

| 参数名 | 类型 | 必选 | 说明 |
|--------|------|------|------|
| w | integer | 可选 | 缩放至指定宽度 |
| h | integer | 可选 | 缩放至指定高度 |
| x | integer | 可选 | 裁剪横坐标（左上角为原点） |
| y | integer | 可选 | 裁剪纵坐标（左上角为原点） |

#### 返回说明

- 重定向到缩放后的图片地址
- 当指定w或h时，会按照原图宽高比缩放到指定宽高并居中裁剪
- 当指定x或y时，自定义裁剪起始坐标

**示例：**
- 原图：`https://pic1.imgdb.cn/item/5b7153f79dc6d696149d96cb.jpg`
- 缩放到宽度300：`https://pic1.imgdb.cn/item/5b7153f79dc6d696149d96cb.jpg?w=300`

---

## 返回格式不清楚的列表

以下接口的返回格式在文档中未详细说明，建议实际调用测试：

1. **图片列表接口** (`/timeline`) - 文档中仅说明返回类型为JSON，但未列出具体的返回字段结构

更新：返回示例：
```
{
    "docs": [
        {
            "_id": "69eb33fb673fb9750a2ad9e7",
            "categories": [
                "blog"
            ],
            "created_at": "2026-04-24 17:12:27",
            "uid": 183228,
            "size": 1004483,
            "format": "jpg",
            "filename": "wallhaven-9o2d7x.jpg",
            "sexy": false,
            "height": 2433,
            "width": 5401,
            "urls": {},
            "vip": 1,
            "visit": 0,
            "url": "https://pic1.imgdb.cn/item/69eb33fb673fb9750a2ad9e7.jpg"
        },
        {
            "_id": "69eb33fa673fb9750a2ad9e5",
            "categories": [
                "blog"
            ],
            "created_at": "2026-04-24 17:12:26",
            "uid": 183228,
            "size": 4941873,
            "format": "jpg",
            "filename": "fa128_35_Letter2_4k.jpg",
            "sexy": false,
            "height": 4200,
            "width": 2625,
            "urls": {},
            "vip": 1,
            "visit": 0,
            "url": "https://pic1.imgdb.cn/item/69eb33fa673fb9750a2ad9e5.jpg"
        },
        {
            "_id": "69eb33f8673fb9750a2ad9d8",
            "categories": [
                "blog"
            ],
            "created_at": "2026-04-24 17:12:24",
            "uid": 183228,
            "size": 3353952,
            "format": "jpg",
            "filename": "8_silverdream2_4k_3976c.jpg",
            "sexy": false,
            "height": 2636,
            "width": 4529,
            "urls": {},
            "vip": 1,
            "visit": 0,
            "url": "https://pic1.imgdb.cn/item/69eb33f8673fb9750a2ad9d8.jpg"
        },
        {
            "_id": "69eb33f7673fb9750a2ad9d3",
            "categories": [
                "blog"
            ],
            "created_at": "2026-04-24 17:12:23",
            "uid": 183228,
            "size": 5094662,
            "format": "jpg",
            "filename": "6TianNan3_4k_6e30c.jpg",
            "sexy": false,
            "height": 2295,
            "width": 4080,
            "urls": {},
            "vip": 1,
            "visit": 0,
            "url": "https://pic1.imgdb.cn/item/69eb33f7673fb9750a2ad9d3.jpg"
        },
        {
            "_id": "69eb33f5673fb9750a2ad9b9",
            "categories": [
                "blog"
            ],
            "created_at": "2026-04-24 17:12:21",
            "uid": 183228,
            "size": 4631606,
            "format": "jpg",
            "filename": "5TianNan2_4k_7b179.jpg",
            "sexy": false,
            "height": 4320,
            "width": 2222,
            "urls": {},
            "vip": 1,
            "visit": 0,
            "url": "https://pic1.imgdb.cn/item/69eb33f5673fb9750a2ad9b9.jpg"
        },
        {
            "_id": "69eb33f3673fb9750a2ad9b4",
            "categories": [
                "blog"
            ],
            "created_at": "2026-04-24 17:12:19",
            "uid": 183228,
            "size": 983896,
            "format": "jpg",
            "filename": "4TianNan1_4k_fb78c (1).jpg",
            "sexy": false,
            "height": 1949,
            "width": 4028,
            "urls": {},
            "vip": 1,
            "visit": 0,
            "url": "https://pic1.imgdb.cn/item/69eb33f3673fb9750a2ad9b4.jpg"
        },
        {
            "_id": "69eb33f2673fb9750a2ad9a4",
            "categories": [
                "blog"
            ],
            "created_at": "2026-04-24 17:12:18",
            "uid": 183228,
            "size": 394962,
            "format": "jpg",
            "filename": "5_ec1aad8241.jpg",
            "sexy": false,
            "height": 1760,
            "width": 1000,
            "urls": {},
            "vip": 1,
            "visit": 0,
            "url": "https://pic1.imgdb.cn/item/69eb33f2673fb9750a2ad9a4.jpg"
        },
        {
            "_id": "69e35908214d2a8a53d77543",
            "categories": [
                "blog"
            ],
            "created_at": "2026-04-18 18:12:24",
            "uid": 183228,
            "size": 558835,
            "format": "png",
            "filename": "\u5c4f\u5e55\u622a\u56fe 2026-04-18 181143.png",
            "sexy": false,
            "height": 1522,
            "width": 2557,
            "urls": {},
            "vip": 1,
            "visit": 0,
            "url": "https://pic1.imgdb.cn/item/69e35908214d2a8a53d77543.png"
        },
        {
            "_id": "69e35908214d2a8a53d77544",
            "categories": [
                "blog"
            ],
            "created_at": "2026-04-18 18:12:24",
            "uid": 183228,
            "size": 545100,
            "format": "png",
            "filename": "\u5c4f\u5e55\u622a\u56fe 2026-04-18 181202.png",
            "sexy": false,
            "height": 1518,
            "width": 2557,
            "urls": {},
            "vip": 1,
            "visit": 0,
            "url": "https://pic1.imgdb.cn/item/69e35908214d2a8a53d77544.png"
        },
        {
            "_id": "69e32087c450c427a6095249",
            "categories": [
                "blog"
            ],
            "created_at": "2026-04-18 14:11:19",
            "uid": 183228,
            "size": 155401,
            "format": "png",
            "filename": "\u5c4f\u5e55\u622a\u56fe 2026-04-18 141056.png",
            "sexy": false,
            "height": 948,
            "width": 1510,
            "urls": {},
            "vip": 1,
            "visit": 0,
            "url": "https://pic1.imgdb.cn/item/69e32087c450c427a6095249.png"
        },
        {
            "_id": "69db5c69d93192251ec335c5",
            "categories": [
                "\u9ed8\u8ba4\u76f8\u518c"
            ],
            "created_at": "2026-04-12 16:48:41",
            "uid": 183228,
            "size": 4357601,
            "format": "png",
            "filename": "wallhaven-1qk5m1.png",
            "sexy": false,
            "height": 1150,
            "width": 2048,
            "urls": {},
            "vip": 1,
            "visit": 0,
            "url": "https://pic1.imgdb.cn/item/69db5c69d93192251ec335c5.png"
        }
    ],
    "page": 1,
    "size": 50,
    "pages": 1,
    "total": 11
}
```

---

## 注意事项

1. **上传限制**：
   - 免费用户：最多同时上传5张图片
   - 基础版及高级版：最多同时上传100张图片
   - 专业版以上：不限制

2. **删除限制**：每次最多删除1000张图片

3. **相册设置限制**：
   - 每次最多修改1000张图片
   - 最多设置10个相册

4. **临时验证**：临时验证参数会在时间戳过期10分钟后失效

5. **违法检测**：所有图片均需通过AI检测，请勿上传任何违法图片。免费版账号若检测到违法图片达到5张会暂时停用上传功能

---

## 客户端配置

### PicGo 配置

```
API地址: https://api.superbed.cn/upload
POST参数名: file
JSON路径: url
自定义Body: {"categories": "这里填相册名，可留空", "token": "这里填您自己的token"}
```

### ShareX 配置

```json
{
  "Name": "聚合图床",
  "DestinationType": "ImageUploader",
  "RequestType": "POST",
  "RequestURL": "https://api.superbed.cn/upload",
  "FileFormName": "file",
  "Arguments": {
    "token": "这里填您自己的token",
    "categories": "这里填相册名，可留空",
    "file": "$input$"
  },
  "ResposeType": "Text",
  "URL": "$json:url$"
}
```
