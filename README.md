# Personal S3 Drive

A simple, Google Drive-like file storage system built on AWS S3. Upload, download, and manage your files through a beautiful web interface.

## Features

- 📁 **Drag & Drop Upload**: Simply drag files into the browser
- 🖼️ **File Preview**: Visual icons for different file types
- ⬇️ **Easy Download**: One-click file downloads
- 🗑️ **File Management**: Delete unwanted files
- 📱 **Responsive Design**: Works on desktop and mobile
- 🔒 **Secure**: Uses AWS Cognito for authentication
- 💰 **Cost-Effective**: Pay only for what you store and transfer

## Supported File Types

- **Images**: JPG, PNG, GIF, SVG, BMP
- **Videos**: MP4, AVI, MOV, WMV, WebM
- **Audio**: MP3, WAV, FLAC, AAC, OGG
- **Documents**: PDF, DOC, DOCX, TXT, XLS, XLSX, PPT, PPTX
- **Archives**: ZIP, RAR, 7Z, TAR, GZ
- **Code**: JS, HTML, CSS, Python, Java, C++
- **And many more...**

## Prerequisites

- AWS CLI installed and configured with appropriate permissions
- An AWS account with access to S3, Cognito, and IAM services
- A modern web browser

## Quick Setup

1. **Clone or download this project**
   ```bash
   cd s3-drive
   ```

2. **Make setup script executable**
   ```bash
   chmod +x setup-aws.sh
   chmod +x cleanup-aws.sh
   ```

3. **Run the setup script**
   ```bash
   ./setup-aws.sh
   ```

4. **Open the application**
   ```bash
   open index.html
   ```
   Or simply double-click `index.html` to open it in your browser.

## What the Setup Script Does

The setup script automatically creates:

- **S3 Bucket**: For storing your files
- **Bucket Policy**: Allows public read access to uploaded files
- **CORS Configuration**: Enables web uploads from your browser
- **Cognito Identity Pool**: Provides temporary AWS credentials
- **IAM Role**: Grants necessary permissions for file operations

## Usage

1. **Upload Files**: 
   - Drag and drop files onto the upload area
   - Or click "Choose Files" to select files

2. **View Files**: 
   - All uploaded files appear in the grid below
   - File icons indicate the file type

3. **Download Files**: 
   - Click the "Download" button on any file

4. **Delete Files**: 
   - Click the "Delete" button and confirm

## Security Notes

- Files are stored in a public S3 bucket (readable by anyone with the URL)
- For private files, consider modifying the bucket policy
- The Cognito Identity Pool allows unauthenticated access
- Monitor your AWS usage to avoid unexpected charges

## Cost Considerations

AWS charges for:
- **S3 Storage**: ~$0.023 per GB per month
- **Data Transfer**: First 1GB free per month, then ~$0.09 per GB
- **Requests**: PUT/POST ~$0.005 per 1,000 requests

For personal use with moderate file storage, costs are typically under $5/month.

## Customization

### Change Upload Location
Edit `app.js` and modify the `key` in the `uploadFile` method:
```javascript
const key = `my-folder/${Date.now()}-${file.name}`;
```

### Add File Type Restrictions
Add validation in the `handleFiles` method:
```javascript
const allowedTypes = ['image/jpeg', 'image/png', 'application/pdf'];
if (!allowedTypes.includes(file.type)) {
    this.showMessage(`File type ${file.type} not allowed`, 'error');
    return;
}
```

### Modify Styling
Edit the CSS in `index.html` to customize the appearance.

## Troubleshooting

### "Failed to load files" Error
- Check that your AWS credentials are properly configured
- Verify the bucket name and region in `app.js`
- Ensure the Cognito Identity Pool ID is correct

### Upload Failures
- Check file size limits (default S3 limit is 5TB per file)
- Verify CORS configuration on your S3 bucket
- Check browser console for detailed error messages

### Permission Errors
- Ensure the IAM role has proper S3 permissions
- Verify the Cognito Identity Pool is configured correctly

## Cleanup

To remove all AWS resources and stop charges:

```bash
./cleanup-aws.sh
```

This will delete:
- The S3 bucket and all files
- The Cognito Identity Pool
- The IAM role and policies

## Advanced Features

### Add Authentication
To require user login, modify the Cognito Identity Pool to disable unauthenticated access and integrate with Cognito User Pools.

### Add File Sharing
Generate pre-signed URLs with expiration times for secure file sharing.

### Add File Versioning
Enable S3 versioning to keep multiple versions of files.

### Add Lifecycle Policies
Automatically move old files to cheaper storage classes or delete them.

## Support

For AWS-related issues, consult the [AWS Documentation](https://docs.aws.amazon.com/).

For application issues, check the browser console for error messages.

## License

This project is open source and available under the MIT License.
