package com.beajom.privatevault;
public final class UpdateProvider extends android.content.ContentProvider {
    @Override public boolean onCreate(){return true;}
    @Override public String getType(android.net.Uri u){return "application/vnd.android.package-archive";}
    @Override public android.os.ParcelFileDescriptor openFile(android.net.Uri u,String mode)throws java.io.FileNotFoundException{
        if(!"r".equals(mode)||!"/verified.apk".equals(u.getPath()))throw new java.io.FileNotFoundException();
        return android.os.ParcelFileDescriptor.open(new java.io.File(getContext().getCacheDir(),"privatevault-update.apk"),android.os.ParcelFileDescriptor.MODE_READ_ONLY);
    }
    @Override public android.database.Cursor query(android.net.Uri u,String[] projection,String selection,String[] args,String order){
        if(!"/verified.apk".equals(u.getPath()))return null;
        String[] columns=projection!=null?projection:new String[]{android.provider.OpenableColumns.DISPLAY_NAME,android.provider.OpenableColumns.SIZE};
        android.database.MatrixCursor c=new android.database.MatrixCursor(columns);
        Object[] values=new Object[columns.length];for(int i=0;i<columns.length;i++){if(android.provider.OpenableColumns.DISPLAY_NAME.equals(columns[i]))values[i]="PrivateVault.apk";else if(android.provider.OpenableColumns.SIZE.equals(columns[i]))values[i]=new java.io.File(getContext().getCacheDir(),"privatevault-update.apk").length();}
        c.addRow(values);return c;
    }
    @Override public android.net.Uri insert(android.net.Uri u,android.content.ContentValues v){throw new UnsupportedOperationException();}
    @Override public int update(android.net.Uri u,android.content.ContentValues v,String s,String[] a){throw new UnsupportedOperationException();}
    @Override public int delete(android.net.Uri u,String s,String[] a){throw new UnsupportedOperationException();}
}